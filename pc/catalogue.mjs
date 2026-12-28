import { catalogue } from './geometry.mjs'
if (!process.argv[2]) throw Error('Give the folder to catalogue')
process.stdout.write(JSON.stringify(catalogue(process.argv[2])))
