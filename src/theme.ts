import { useColorScheme } from 'nitro-ui-renderer'
import regular from './assets/fonts/Figtree-Regular.ttf'
import semibold from './assets/fonts/Figtree-SemiBold.ttf'
import bold from './assets/fonts/Figtree-Bold.ttf'
import mono from './assets/fonts/JetBrainsMonoNL-Regular.ttf'

export const fonts = { regular, semibold, bold, mono }
export type Weight = keyof typeof fonts
const light = { bg: '#FFD447', ink: '#1C1A14', card: '#FFFFFF', code: '#F4F1E8', line: '#DCD7C8', soft: '#66614F', act: '#1C1A14', actInk: '#FFFFFF', ok: '#DFF3DF', okLine: '#3D8B45', no: '#FFE4DA', noLine: '#C65330', pick: '#FFF3C4', off: '#E9E5D8', offInk: '#7A7565' }
export type Theme = typeof light
const dark: Theme = { bg: '#24221C', ink: '#F6F1E2', card: '#312E27', code: '#24221C', line: '#565144', soft: '#BDB6A3', act: '#FFD447', actInk: '#1C1A14', ok: '#24402A', okLine: '#5DAF66', no: '#4D2C20', noLine: '#E0704C', pick: '#4A4224', off: '#403C32', offInk: '#A39C89' }
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light)
