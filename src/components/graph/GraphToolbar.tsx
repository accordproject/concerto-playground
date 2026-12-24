import { useState } from "react";
import type {
  Declaration,
  DeclarationDialogKind,
} from "../../utils/graph/types";
import {
  DECLARATION_TYPES,
  ALL_TYPES,
  getAvailableTypes,
  getExtendsCandidates,
  getMapKeyTypes,
  getMapValueTypes,
} from "../../utils/graph/types";
import { TOOLBAR_STRINGS, DIALOG_STRINGS, SHORTCUT_STRINGS } from "./strings";
import {
  useKeyboardShortcuts,
  formatShortcut,
} from "../../hooks/useKeyboardShortcuts";
import { SHORTCUT_COMBOS } from "../../utils/shortcutCombos";
import { identifierError } from "../form/validation";

// Tooltip texts carry the live keybinding, formatted for the platform.
const searchKbdHint = formatShortcut(SHORTCUT_COMBOS.searchNodes);
const undoTitle = `${SHORTCUT_STRINGS.undo} (${formatShortcut(SHORTCUT_COMBOS.undo)})`;
const redoTitle = `${SHORTCUT_STRINGS.redo} (${formatShortcut(SHORTCUT_COMBOS.redoPrimary)})`;
const searchTitle = `${SHORTCUT_STRINGS.searchNodes} (${searchKbdHint})`;

interface GraphToolbarProps {
  declarations: Declaration[];
  onAddDeclaration: (decl: Declaration) => void;
  onAddProperty: (
    declName: string,
    propName: string,
    propType: string,
    isOptional: boolean,
    isArray: boolean,
    isRelationship: boolean,
  ) => void;
  onAddEnumValue: (declName: string, value: string) => void;
  onSetSuperType: (declName: string, superType: string | undefined) => void;
  activeDialog: { type: DeclarationDialogKind; declName: string } | null;
  onCloseDialog: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onOpenSearch: () => void;
  onImport: () => void;
  onExport: () => void;
  /** CTO panel toggle, shown only in embedded (headless / toolbar=false)
      mode where the app header's own toggle is hidden. */
  showText?: boolean;
  onToggleText?: () => void;
}

export function GraphToolbar({
  declarations,
  onAddDeclaration,
  onAddProperty,
  onAddEnumValue,
  onSetSuperType,
  activeDialog,
  onCloseDialog,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onOpenSearch,
  onImport,
  onExport,
  showText,
  onToggleText,
}: GraphToolbarProps) {
  const [showAddDecl, setShowAddDecl] = useState(false);

  // The add-declaration dialog is local to the toolbar, so it handles its
  // own Escape; the graph editor owns Escape for the dialogs it opens.
  useKeyboardShortcuts([
    {
      key: "Escape",
      allowInInput: true,
      enabled: showAddDecl,
      description: SHORTCUT_STRINGS.closeDialog,
      category: SHORTCUT_STRINGS.categoryNavigation,
      handler: () => setShowAddDecl(false),
    },
  ]);

  return (
    <div data-tour="graph-toolbar" style={toolbarStyle}>
      {onToggleText && (
        <button
          onClick={onToggleText}
          style={{ ...pillBtn, background: showText ? "#3182ce" : "#4a5568" }}
          title={
            showText
              ? TOOLBAR_STRINGS.hideCtoTooltip
              : TOOLBAR_STRINGS.showCtoTooltip
          }
        >
          {showText ? TOOLBAR_STRINGS.hideCto : TOOLBAR_STRINGS.showCto}
        </button>
      )}
      <button
        onClick={onImport}
        style={pillBtn}
        title={TOOLBAR_STRINGS.importTooltip}
      >
        {TOOLBAR_STRINGS.importLabel}
      </button>
      <button
        onClick={onExport}
        style={pillBtn}
        title={TOOLBAR_STRINGS.exportTooltip}
      >
        {TOOLBAR_STRINGS.exportLabel}
      </button>

      <div style={sep} />

      <button
        onClick={() => setShowAddDecl(true)}
        style={{ ...pillBtn, background: "#3182ce" }}
        title={TOOLBAR_STRINGS.addDeclarationTooltip}
      >
        {TOOLBAR_STRINGS.addDeclaration}
      </button>

      <div style={sep} />

      <button
        onClick={onUndo}
        disabled={!canUndo}
        style={{ ...arrowBtn, opacity: canUndo ? 1 : 0.25 }}
        title={undoTitle}
      >
        {TOOLBAR_STRINGS.undoIcon}
      </button>
      <button
        onClick={onRedo}
        disabled={!canRedo}
        style={{ ...arrowBtn, opacity: canRedo ? 1 : 0.25 }}
        title={redoTitle}
      >
        {TOOLBAR_STRINGS.redoIcon}
      </button>

      <div style={sep} />

      <button onClick={onOpenSearch} style={searchBtn} title={searchTitle}>
        <span style={{ color: "#38b2ac" }}>{TOOLBAR_STRINGS.searchIcon}</span>
        {TOOLBAR_STRINGS.searchNodes}
        <span style={kbdHint}>{searchKbdHint}</span>
      </button>

      <div style={legendStyle}>
        <span style={legendItem}>
          <span style={{ ...dot, background: "#63b3ed" }} />
          {TOOLBAR_STRINGS.legendProperty}
        </span>
        <span style={legendItem}>
          <span style={{ ...dot, background: "#fc8181" }} />
          {TOOLBAR_STRINGS.legendRelationship}
        </span>
        <span style={legendItem}>
          <span style={{ ...dot, background: "#b794f4" }} />
          {TOOLBAR_STRINGS.legendExtends}
        </span>
      </div>

      {showAddDecl && (
        <AddDeclarationDialog
          declarations={declarations}
          onAdd={(decl) => {
            onAddDeclaration(decl);
            setShowAddDecl(false);
          }}
          onClose={() => setShowAddDecl(false)}
        />
      )}

      {activeDialog?.type === "property" && (
        <AddPropertyDialog
          declName={activeDialog.declName}
          declarations={declarations}
          onAdd={(propName, propType, isOptional, isArray, isRelationship) => {
            onAddProperty(
              activeDialog.declName,
              propName,
              propType,
              isOptional,
              isArray,
              isRelationship,
            );
            onCloseDialog();
          }}
          onClose={onCloseDialog}
        />
      )}

      {activeDialog?.type === "enum-value" && (
        <AddEnumValueDialog
          declName={activeDialog.declName}
          onAdd={(value) => {
            onAddEnumValue(activeDialog.declName, value);
            onCloseDialog();
          }}
          onClose={onCloseDialog}
        />
      )}

      {activeDialog?.type === "inheritance" && (
        <SetInheritanceDialog
          declName={activeDialog.declName}
          declarations={declarations}
          onSet={(superType) => {
            onSetSuperType(activeDialog.declName, superType);
            onCloseDialog();
          }}
          onClose={onCloseDialog}
        />
      )}
    </div>
  );
}

function AddDeclarationDialog({
  declarations,
  onAdd,
  onClose,
}: {
  declarations: Declaration[];
  onAdd: (decl: Declaration) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState<Declaration["type"]>("concept");
  const [mapKeyType, setMapKeyType] = useState("String");
  const [mapValueType, setMapValueType] = useState("String");

  const allTypeOptions = getAvailableTypes(declarations);
  const mapKeyOptions = getMapKeyTypes(declarations);
  const mapValueOptions = getMapValueTypes(declarations);

  const [scalarExtends, setScalarExtends] = useState("String");

  const handleSubmit = () => {
    const trimmedName = name.trim();
    const validationError = identifierError(trimmedName);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    const decl: Declaration = {
      name: name.trim(),
      type,
      isAbstract: false,
      properties: [],
      enumValues: [],
      identified: "none",
      decorators: [],
    };
    if (type === "map") {
      decl.mapDeclaration = { keyType: mapKeyType, valueType: mapValueType };
    }
    if (type === "scalar") {
      decl.scalarExtends = scalarExtends;
      decl.scalarValidators = {};
    }
    onAdd(decl);
  };

  return (
    <div style={dialogOverlay} onClick={onClose}>
      <div style={dialogStyle} onClick={(e) => e.stopPropagation()}>
        <h3 style={dialogTitle}>{DIALOG_STRINGS.addDeclarationTitle}</h3>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as Declaration["type"])}
          style={inputStyle}
        >
          {DECLARATION_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={DIALOG_STRINGS.declarationNamePlaceholder}
          style={inputStyle}
          autoFocus
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        />
        {error && (
          <div role="alert" style={{ color: "#fc8181", fontSize: 12 }}>
            {error}
          </div>
        )}
        {type === "scalar" && (
          <>
            <label style={fieldLabel}>
              {DIALOG_STRINGS.extendsPrimitiveLabel}
            </label>
            <select
              value={scalarExtends}
              onChange={(e) => setScalarExtends(e.target.value)}
              style={inputStyle}
            >
              {ALL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </>
        )}
        {type === "map" && (
          <>
            <label style={fieldLabel}>{DIALOG_STRINGS.mapKeyTypeLabel}</label>
            <select
              value={mapKeyType}
              onChange={(e) => setMapKeyType(e.target.value)}
              style={inputStyle}
            >
              {mapKeyOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <label style={fieldLabel}>{DIALOG_STRINGS.mapValueTypeLabel}</label>
            <select
              value={mapValueType}
              onChange={(e) => setMapValueType(e.target.value)}
              style={inputStyle}
            >
              {mapValueOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </>
        )}
        <div style={dialogButtons}>
          <button
            onClick={handleSubmit}
            style={{ ...btnStyle, background: "#3182ce" }}
          >
            {DIALOG_STRINGS.add}
          </button>
          <button onClick={onClose} style={btnStyle}>
            {DIALOG_STRINGS.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}

function AddPropertyDialog({
  declName,
  declarations,
  onAdd,
  onClose,
}: {
  declName: string;
  declarations: Declaration[];
  onAdd: (
    name: string,
    type: string,
    isOptional: boolean,
    isArray: boolean,
    isRelationship: boolean,
  ) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState("String");
  const [isOptional, setIsOptional] = useState(false);
  const [isArray, setIsArray] = useState(false);
  const [isRelationship, setIsRelationship] = useState(false);

  const availableTypes = getAvailableTypes(declarations, declName);

  const handleSubmit = () => {
    const trimmedName = name.trim();
    const validationError = identifierError(trimmedName);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    onAdd(trimmedName, type, isOptional, isArray, isRelationship);
  };

  return (
    <div style={dialogOverlay} onClick={onClose}>
      <div style={dialogStyle} onClick={(e) => e.stopPropagation()}>
        <h3 style={dialogTitle}>{DIALOG_STRINGS.addPropertyTitle(declName)}</h3>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          style={inputStyle}
        >
          {availableTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          placeholder={DIALOG_STRINGS.propertyNamePlaceholder}
          style={inputStyle}
          autoFocus
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        />
        {error && (
          <div role="alert" style={{ color: "#fc8181", fontSize: 12 }}>
            {error}
          </div>
        )}
        <div style={{ display: "flex", gap: 16, marginTop: 8 }}>
          <label style={checkboxLabel}>
            <input
              type="checkbox"
              checked={isOptional}
              onChange={(e) => setIsOptional(e.target.checked)}
            />{" "}
            {DIALOG_STRINGS.optionalLabel}
          </label>
          <label style={checkboxLabel}>
            <input
              type="checkbox"
              checked={isArray}
              onChange={(e) => setIsArray(e.target.checked)}
            />{" "}
            {DIALOG_STRINGS.arrayLabel}
          </label>
          <label style={checkboxLabel}>
            <input
              type="checkbox"
              checked={isRelationship}
              onChange={(e) => setIsRelationship(e.target.checked)}
            />
            {DIALOG_STRINGS.relationshipLabel}
          </label>
        </div>
        <div style={dialogButtons}>
          <button
            onClick={handleSubmit}
            style={{ ...btnStyle, background: "#3182ce" }}
          >
            {DIALOG_STRINGS.add}
          </button>
          <button onClick={onClose} style={btnStyle}>
            {DIALOG_STRINGS.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}

function AddEnumValueDialog({
  declName,
  onAdd,
  onClose,
}: {
  declName: string;
  onAdd: (value: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState("");
  const handleSubmit = () => {
    if (value.trim()) onAdd(value.trim());
  };

  return (
    <div style={dialogOverlay} onClick={onClose}>
      <div style={dialogStyle} onClick={(e) => e.stopPropagation()}>
        <h3 style={dialogTitle}>
          {DIALOG_STRINGS.addEnumValueTitle(declName)}
        </h3>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={DIALOG_STRINGS.enumValuePlaceholder}
          style={inputStyle}
          autoFocus
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        />
        <div style={dialogButtons}>
          <button
            onClick={handleSubmit}
            style={{ ...btnStyle, background: "#d69e2e" }}
          >
            {DIALOG_STRINGS.add}
          </button>
          <button onClick={onClose} style={btnStyle}>
            {DIALOG_STRINGS.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}

function SetInheritanceDialog({
  declName,
  declarations,
  onSet,
  onClose,
}: {
  declName: string;
  declarations: Declaration[];
  onSet: (superType: string | undefined) => void;
  onClose: () => void;
}) {
  const [superType, setSuperType] = useState("");
  const candidates = getExtendsCandidates(declarations, declName);

  return (
    <div style={dialogOverlay} onClick={onClose}>
      <div style={dialogStyle} onClick={(e) => e.stopPropagation()}>
        <h3 style={dialogTitle}>
          {DIALOG_STRINGS.setInheritanceTitle(declName)}
        </h3>
        <select
          value={superType}
          onChange={(e) => setSuperType(e.target.value)}
          style={inputStyle}
        >
          <option value="">{DIALOG_STRINGS.noInheritanceOption}</option>
          {candidates.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div style={dialogButtons}>
          <button
            onClick={() => onSet(superType || undefined)}
            style={{ ...btnStyle, background: "#805ad5" }}
          >
            {DIALOG_STRINGS.set}
          </button>
          <button onClick={onClose} style={btnStyle}>
            {DIALOG_STRINGS.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}

const toolbarStyle: React.CSSProperties = {
  padding: "10px 10px",
  background: "#171d2b",
  borderBottom: "1px solid #2d3748",
  display: "flex",
  alignItems: "center",
  gap: 6,
  flexShrink: 0,
  position: "relative",
};

const pillBtn: React.CSSProperties = {
  background: "#4a5568",
  color: "#e2e8f0",
  border: "none",
  borderRadius: 6,
  padding: "5px 12px",
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 600,
  whiteSpace: "nowrap",
  flexShrink: 0,
  transition: "background 0.15s, opacity 0.15s",
};

const btnStyle: React.CSSProperties = {
  background: "#4a5568",
  color: "#e2e8f0",
  border: "none",
  borderRadius: 6,
  padding: "6px 14px",
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 600,
};

const arrowBtn: React.CSSProperties = {
  background: "transparent",
  color: "#a0aec0",
  border: "none",
  borderRadius: 6,
  padding: "3px 6px",
  cursor: "pointer",
  fontSize: 16,
  lineHeight: 1,
  transition: "opacity 0.15s",
};

const sep: React.CSSProperties = {
  width: 1,
  height: 20,
  background: "#4a5568",
  flexShrink: 0,
};

const searchBtn: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  background: "#2d3748",
  color: "#a0aec0",
  border: "1px solid #4a5568",
  borderRadius: 6,
  padding: "4px 11px",
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 600,
};

const kbdHint: React.CSSProperties = {
  fontSize: 10,
  border: "1px solid #4a5568",
  borderRadius: 4,
  padding: "0px 5px",
  marginLeft: 2,
  color: "#718096",
};

const legendStyle: React.CSSProperties = {
  display: "flex",
  gap: 14,
  marginLeft: "auto",
  fontSize: 11,
  color: "#718096",
};

const legendItem: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 5,
};

const dot: React.CSSProperties = {
  width: 7,
  height: 7,
  borderRadius: "50%",
  display: "inline-block",
};

const dialogOverlay: React.CSSProperties = {
  position: "fixed",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: "rgba(0,0,0,0.5)",
  zIndex: 1000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const dialogStyle: React.CSSProperties = {
  background: "#2d3748",
  borderRadius: 8,
  padding: 20,
  minWidth: 320,
  boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
  border: "1px solid #4a5568",
};

const dialogTitle: React.CSSProperties = {
  margin: "0 0 12px",
  color: "#e2e8f0",
  fontSize: 14,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  background: "#1a202c",
  color: "#e2e8f0",
  border: "1px solid #4a5568",
  borderRadius: 4,
  fontSize: 13,
  marginTop: 8,
  outline: "none",
  boxSizing: "border-box",
};

const fieldLabel: React.CSSProperties = {
  display: "block",
  marginTop: 8,
  fontSize: 11,
  color: "#a0aec0",
};

const dialogButtons: React.CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 12,
};

const checkboxLabel: React.CSSProperties = {
  color: "#a0aec0",
  fontSize: 12,
  display: "flex",
  alignItems: "center",
  gap: 4,
};
