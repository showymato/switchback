/** Structured data for a script tag. Escapes "<" so partner-written text can't close the tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
