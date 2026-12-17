const RELATIVE = /(?:(?<!r)em|%|ex|ch|smaller|larger|inherit)$/u;

const PRESERVED = /^(?:pre|preserve|break-spaces)/u;

const isZero = (value: string | undefined) =>
  Number(/^[\d.]+/u.exec(value ?? "")?.[0] ?? Number.NaN) === 0;

export interface Inherited {
  readonly isInvisible: boolean;
  readonly isPreserved: boolean;
  readonly isTiny: boolean;
}

/** The declarations of a `style` attribute, the last of each property. */
export const declarationsOf = (style: string) =>
  new Map(
    style
      .toLowerCase()
      .split(";")
      .map((declaration) => {
        const colon = declaration.indexOf(":");

        return [
          declaration.slice(0, colon).trim(),
          declaration
            .slice(colon + 1)
            .replace("!important", "")
            .trim(),
        ] as const;
      })
  );

const isTiny = (size: string | undefined, isAroundTiny: boolean) => {
  if (size === undefined || (isAroundTiny && RELATIVE.test(size))) {
    return isAroundTiny;
  }

  return isZero(size);
};

const isInvisible = (
  visibility: string | undefined,
  isAroundInvisible: boolean
) => {
  if (visibility === undefined || visibility === "inherit") {
    return isAroundInvisible;
  }

  return visibility === "hidden" || visibility === "collapse";
};

const isPreserved = (
  whiteSpace: string | undefined,
  isAroundPreserved: boolean
) =>
  whiteSpace === undefined || whiteSpace === "inherit"
    ? isAroundPreserved
    : PRESERVED.test(whiteSpace);

export const inheritedBy = (
  declarations: ReadonlyMap<string, string>,
  around: Inherited
) => ({
  isInvisible: isInvisible(declarations.get("visibility"), around.isInvisible),
  isPreserved: isPreserved(declarations.get("white-space"), around.isPreserved),
  isTiny: isTiny(declarations.get("font-size"), around.isTiny),
});

export const isTransparent = (declarations: ReadonlyMap<string, string>) =>
  isZero(declarations.get("opacity"));
