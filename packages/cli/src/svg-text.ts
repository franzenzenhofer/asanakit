import { parseXml, XmlElement } from '@rgrove/parse-xml';

/** What a <text> says, with the white space that a picture shows of it. A no-break space is not white space here. */
const wordsOf = ({ text }: XmlElement): string => text.replace(/[ \t\r\n]+/g, ' ').replace(/^ | $/g, '');

const textsIn = (element: XmlElement): readonly string[] =>
  element.name === 'text' ? [wordsOf(element)] : element.children.filter((child) => child instanceof XmlElement).flatMap(textsIn);

/** Every text that an SVG draws. Its title and its description are for a screen reader and are not among them. */
export const drawnTexts = (svg: string): readonly string[] => {
  const { root } = parseXml(svg);
  return root === null ? [] : textsIn(root);
};
