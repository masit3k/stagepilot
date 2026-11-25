type FieldError<F extends string> = {
  readonly field: F;
  readonly message: string;
};

export function hasFieldError<F extends string>(
  errors: readonly FieldError<F>[],
  field: F,
): boolean {
  return errors.some((error) => error.field === field);
}

/** R9: chyby domény se ukazují u pole, ke kterému patří. */
export function FieldErrors<F extends string>({
  errors,
  field,
}: {
  errors: readonly FieldError<F>[];
  field: F;
}) {
  const messages = [
    ...new Set(
      errors
        .filter((error) => error.field === field)
        .map((error) => error.message),
    ),
  ];
  if (messages.length === 0) return null;
  return (
    <span className="band-form__errors">
      {messages.map((message) => (
        <span key={message} className="field-error" role="alert">
          {message}
        </span>
      ))}
    </span>
  );
}
