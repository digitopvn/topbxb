import { toolTitles } from '../tool-titles.js'

export const webTitles = `
const webTitlesByName=${JSON.stringify(toolTitles)};
function webTitle(name){return webTitlesByName[name]?.[vi?0:1]||name.replaceAll('_',' ')}
`
