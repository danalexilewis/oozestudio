import { Raycaster, Vector3, DoubleSide } from 'three'
import { hookVariant } from '../app/samples.ts'
import { hash, mesh, preview, uri } from './geometry.mjs'

const fixtures = [false, true].map((deep) => ({ deep, hash: hash(hookVariant(15, deep)) }))

export function supportedHook(checksum) {
  return fixtures.some((fixture) => fixture.hash === checksum)
}

export function measureOpening(bytes) {
  const { object, size } = mesh(bytes, 'stl')
  object.material.side = DoubleSide
  object.updateMatrixWorld()
  // Through the middle of both walls of the template's post slot.
  const ray = new Raycaster(new Vector3(-1, size[1] - 7.5, 8), new Vector3(1, 0, 0))
  const intersections = ray
    .intersectObject(object)
    .map((hit) => Math.round(hit.point.x * 1000) / 1000)
  const walls = [...new Set(intersections)]
  if (walls.length !== 4) throw Error('Could not measure both walls of the template opening.')
  return Math.round((walls[2] - walls[1]) * 1000) / 1000
}

export function makeHook(checksum, opening) {
  const source = fixtures.find((fixture) => fixture.hash === checksum)
  if (!source) throw Error('Choose one of the two supplied hook templates.')
  if (
    !Number.isFinite(opening) ||
    opening < 8 ||
    opening > 25 ||
    Math.abs(opening * 10 - Math.round(opening * 10)) > 1e-8
  )
    throw Error('Choose an opening from 8 to 25 mm with up to one decimal place.')
  const bytes = Buffer.from(hookVariant(opening, source.deep))
  const measured = measureOpening(bytes)
  if (measured !== opening) throw Error('The result did not meet the requested opening.')
  return {
    name: 'headrest-hook-' + opening + 'mm.stl',
    opening: measured,
    fromOpening: measureOpening(Buffer.from(hookVariant(15, source.deep))),
    hash: hash(bytes),
    body: uri(bytes, 'model/stl'),
    thumb: preview(mesh(bytes, 'stl').object),
  }
}
