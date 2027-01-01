// @vitest-environment jsdom
import { useReducer } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FormView } from '../../components/form/FormView';
import { workspaceReducer, type WorkspaceState } from '../../state/workspaceReducer';

const A = 'org.a@1.0.0';
const B = 'org.b@1.0.0';
const MODEL_A = `namespace ${A}\n\nconcept Alpha {\n  o String x\n}`;
const MODEL_B = `namespace ${B}\n\nconcept Beta {\n  o String y\n}`;

/** Renames A in the form, with the app's own reducer behind it. */
function renameA(to: string, modelB = MODEL_B): WorkspaceState {
  let state!: WorkspaceState;
  function Workspace() {
    const [current, dispatch] = useReducer(workspaceReducer, {
      models: { [B]: modelB, [A]: MODEL_A },
      activeNamespace: A,
    });
    state = current;
    return (
      <FormView
        models={current.models}
        onModelChange={(ns, cto) => dispatch({ type: 'model-changed', ns, cto })}
        onAddNamespace={() => {}}
        onRemoveNamespace={() => {}}
      />
    );
  }
  render(<Workspace />);
  fireEvent.click(screen.getByTitle(A));
  fireEvent.change(screen.getByDisplayValue(A), { target: { value: to } });
  fireEvent.click(screen.getByText('Save'));
  return state;
}

describe('renaming a namespace in the form', () => {
  afterEach(cleanup);

  it('moves the model to the new name and keeps it active', () => {
    const state = renameA('org.c@1.0.0');
    expect(Object.keys(state.models).sort()).toEqual([B, 'org.c@1.0.0']);
    expect(state.models['org.c@1.0.0']).toContain('concept Alpha');
    expect(state.activeNamespace).toBe('org.c@1.0.0');
  });

  it.each([
    ['another open model', MODEL_B],
    ['another open model that does not parse', `${MODEL_B}\nconcept {`],
  ])('refuses the name of %s', (_case, modelB) => {
    const state = renameA(B, modelB);
    expect(state.models).toEqual({ [A]: MODEL_A, [B]: modelB });
    expect(screen.getByRole('alert').textContent).toContain(`"${B}" is already open`);
  });
});
