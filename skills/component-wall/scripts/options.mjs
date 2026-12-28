import {parseArgs} from 'node:util'

export function readOptions({website = false} = {}) {
  const options = {
    columns: {type: 'string', default: '4'},
    theme: {type: 'string', default: 'light'},
  }
  if (website) options.logo = {type: 'string', default: 'mark'}
  const {values, positionals} = parseArgs({options, allowPositionals: true})
  const columns = Number(values.columns)
  if (!/^\d+$/.test(values.columns) || columns < 1 || columns > 24) {
    throw Error('--columns must be a whole number from 1 to 24')
  }
  if (website && !['mark', 'full'].includes(values.logo)) {
    throw Error('--logo must be mark or full')
  }
  if (!['light', 'dark'].includes(values.theme)) throw Error('--theme must be light or dark')
  return {columns, logo: values.logo, theme: values.theme, positionals}
}
