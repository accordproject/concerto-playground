// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FormView } from '../../components/form/FormView';

const NS = 'org.test@1.0.0';
const MODEL = `namespace ${NS}

enum Status {
  @Term("In progress")
  o OPEN
}

concept Person {
  @Term("Full name")
  o String name
}`;

/** Renders the form on MODEL and returns a reader for the current CTO. */
function renderForm(): () => string {
  let current = MODEL;
  function Workspace() {
    const [cto, setCto] = useState(MODEL);
    current = cto;
    return (
      <FormView
        models={{ [NS]: cto }}
        onModelChange={(_ns, newCto) => setCto(newCto)}
        onAddNamespace={() => {}}
        onRemoveNamespace={() => {}}
      />
    );
  }
  render(<Workspace />);
  return () => current;
}

describe('FormView edits', () => {
  afterEach(cleanup);

  it('keeps decorators when a property is added', () => {
    const cto = renderForm();
    fireEvent.click(screen.getByText('+ add property'));
    expect(cto()).toMatch(/o String newProperty\d+ optional/);
    expect(cto()).toContain('@Term("Full name")\n  o String name');
    expect(cto()).toContain('@Term("In progress")\n  o OPEN');
  });

  it('keeps the decorators of an enum value that is renamed', () => {
    const cto = renderForm();
    fireEvent.click(screen.getByText('OPEN'));
    fireEvent.change(screen.getByDisplayValue('OPEN'), { target: { value: 'ACTIVE' } });
    fireEvent.click(screen.getByText('Save'));
    expect(cto()).toContain('@Term("In progress")\n  o ACTIVE');
  });
});
