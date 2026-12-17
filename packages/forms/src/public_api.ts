// The public entry point for forms: a tree of fields over a signal holding the form's model. Each
// node's value is a focus of the model, and `disabled` rules say which nodes are disabled.

export {
  disabled,
  email,
  form,
  greaterThan,
  isEqual,
  maxLength,
  minLength,
  regex,
  required,
  smaller,
  strictlyGreaterThan,
  strictlySmaller,
} from "./lib/form.ts";
export type {
  DisabledChangedEvent,
  EventSource,
  FormEvent,
  ResetEvent,
  StatusChangedEvent,
  SubmittedEvent,
  TouchedEvent,
  ValueChangedEvent,
  CompareKind,
  CompareRule,
  FieldError,
  FieldState,
  FieldStatus,
  FieldTree,
  NodeError,
  Form,
  FormRule,
  EmailRule,
  LengthRule,
  RegexRule,
} from "./lib/form.ts";
export { markChanged, markTouched, reset, resetState, resetValues, submit } from "./lib/form.ts";
export { FormField } from "./lib/field.ts";
export { FormRoot } from "./lib/form-root.ts";
export { NativeField } from "./lib/native-field.ts";
