import { fontData, fontVersion } from './font-data.js'

const ranges = {
  latin:
    'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  vietnamese:
    'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
}
// The private origin serves its own fonts, so opening a page contacts no third party.
export const fontStyles = Object.keys(fontData)
  .map((key) => {
    const [subset, weight] = key.split('-') as [keyof typeof ranges, string]
    return `@font-face{font-family:'Be Vietnam Pro';font-style:normal;font-weight:${weight};font-display:swap;src:url(/fonts/${fontVersion}/${key}.woff2) format('woff2');unicode-range:${ranges[subset]}}`
  })
  .join('\n')

export function fontFile(version: string, file: string) {
  const data = version === fontVersion && /^[a-z]+-\d{3}\.woff2$/.test(file) && fontData[file.slice(0, -6)]
  return data ? Uint8Array.from(atob(data), (char) => char.charCodeAt(0)) : null
}
