// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { GraphToolbar } from '../../components/graph/GraphToolbar';
import { DIALOG_STRINGS } from '../../components/graph/strings';

function renderToolbar(overrides: Partial<React.ComponentProps<typeof GraphToolbar>> = {}) {
  const props: React.ComponentProps<typeof GraphToolbar> = {
    declarations: [],
    onAddDeclaration: vi.fn(),
    onAddProperty: vi.fn(),
    onAddEnumValue: vi.fn(),
    onSetSuperType: vi.fn(),
    activeDialog: null,
    onCloseDialog: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    canUndo: false,
    canRedo: false,
    onOpenSearch: vi.fn(),
    onImport: vi.fn(),
    onExport: vi.fn(),
    ...overrides,
  };
  return render(<GraphToolbar {...props} />);
}

describe('GraphToolbar dialog escape handling', () => {
  afterEach(() => {
    cleanup();
  });

  it('closes the add-declaration dialog on Escape', () => {
    renderToolbar();

    fireEvent.click(screen.getByText('+ Add'));
    expect(screen.getByText('Add Declaration')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Add Declaration')).toBeNull();
  });

  it('closes the dialog on Escape even while typing in its input', () => {
    renderToolbar();

    fireEvent.click(screen.getByText('+ Add'));
    const nameInput = screen.getByPlaceholderText('Name (e.g. MyContract)');

    fireEvent.keyDown(nameInput, { key: 'Escape' });
    expect(screen.queryByText('Add Declaration')).toBeNull();
  });

  it('does not react to Escape while no dialog is open', () => {
    renderToolbar();

    const notPrevented = fireEvent.keyDown(window, { key: 'Escape' });
    expect(notPrevented).toBe(true);
  });

  it('does not render a Clear or CTO toggle button by default', () => {
    renderToolbar();

    expect(screen.queryByText('Clear')).toBeNull();
    expect(screen.queryByText(/CTO/)).toBeNull();
  });

  it('renders the CTO toggle only when onToggleText is provided', () => {
    const onToggleText = vi.fn();
    renderToolbar({ showText: true, onToggleText });

    fireEvent.click(screen.getByText(/CTO/));
    expect(onToggleText).toHaveBeenCalledTimes(1);
  });
});


describe('GraphToolbar property identifier validation', () => {
  afterEach(() => {
    cleanup();
  });

  it.each(['my prop', '', '   ', '123name', 'my-name'])(
    'rejects invalid property name "%s"',
    (name) => {
      const onAddProperty = vi.fn();

      renderToolbar({
        activeDialog: {
          type: 'property',
          declName: 'Party',
        },
        onAddProperty,
      });

      const nameInput = screen.getByPlaceholderText(
        DIALOG_STRINGS.propertyNamePlaceholder
      );

      fireEvent.change(nameInput, {
        target: { value: name },
      });

      fireEvent.click(screen.getByText('Add', { exact: true }));

      expect(screen.getByRole('alert')).toBeTruthy();
      expect(onAddProperty).not.toHaveBeenCalled();
      expect(screen.getByPlaceholderText(
        DIALOG_STRINGS.propertyNamePlaceholder
      )).toBeTruthy();
    }
  );

  it('accepts a valid property name after correcting invalid input', () => {
    const onAddProperty = vi.fn();

    renderToolbar({
      activeDialog: {
        type: 'property',
        declName: 'Party',
      },
      onAddProperty,
    });

    const nameInput = screen.getByPlaceholderText(
      DIALOG_STRINGS.propertyNamePlaceholder
    );

    fireEvent.change(nameInput, {
      target: { value: 'my prop' },
    });

    fireEvent.keyDown(nameInput, { key: 'Enter' });

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(onAddProperty).not.toHaveBeenCalled();

    fireEvent.change(nameInput, {
      target: { value: 'myProp' },
    });

    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.keyDown(nameInput, { key: 'Enter' });

    expect(onAddProperty).toHaveBeenCalledTimes(1);
    expect(onAddProperty).toHaveBeenCalledWith(
      'Party', 'myProp', 'String', false, false, false
    );
  });
});

describe('GraphToolbar declaration identifier validation', () => {
  afterEach(() => {
    cleanup();
  });

  it.each(['My Contract', '', '   ', '123Contract', 'My-Contract'])(
    'rejects invalid declaration name "%s"',
    (name) => {
      const onAddDeclaration = vi.fn();

      renderToolbar({ onAddDeclaration });

      fireEvent.click(screen.getByText('+ Add'));

      const nameInput = screen.getByPlaceholderText(
        DIALOG_STRINGS.declarationNamePlaceholder
      );

      fireEvent.change(nameInput, {
        target: { value: name },
      });

      fireEvent.click(screen.getByText('Add', { exact: true }));

      expect(screen.getByRole('alert')).toBeTruthy();
      expect(onAddDeclaration).not.toHaveBeenCalled();
      expect(screen.getByText('Add Declaration')).toBeTruthy();
    }
  );

  it('accepts a valid declaration name after correcting invalid input', () => {
    const onAddDeclaration = vi.fn();

    renderToolbar({ onAddDeclaration });

    fireEvent.click(screen.getByText('+ Add'));

    const nameInput = screen.getByPlaceholderText(
      DIALOG_STRINGS.declarationNamePlaceholder
    );

    fireEvent.change(nameInput, {
      target: { value: 'My Contract' },
    });

    fireEvent.keyDown(nameInput, { key: 'Enter' });

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(onAddDeclaration).not.toHaveBeenCalled();

    fireEvent.change(nameInput, {
      target: { value: 'MyContract' },
    });

    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.keyDown(nameInput, { key: 'Enter' });

    expect(onAddDeclaration).toHaveBeenCalledTimes(1);
    expect(onAddDeclaration).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'MyContract',
        type: 'concept',
      })
    );
  });
});
