import { resolve } from 'path'

export const alias = {
  '@shared': resolve(__dirname, '../../packages/shared/src'),
  '@common': resolve(__dirname, 'src/common'),
  '@config': resolve(__dirname, 'src/config'),
  '@database': resolve(__dirname, 'src/database'),
  '@lib': resolve(__dirname, 'src/lib'),
  '@modules': resolve(__dirname, 'src/modules'),
  '@websocket': resolve(__dirname, 'src/websocket'),
}
