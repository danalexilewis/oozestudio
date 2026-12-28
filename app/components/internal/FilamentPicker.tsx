import { useState } from 'react'
import type { Filament } from '../../models/libraries.model.ts'
import { colours, materialChoices } from './filament.ts'
import { Icon } from './Icon.tsx'

export function FilamentPicker({
  value,
  change,
}: {
  value: Filament
  change: (next: Filament) => void
}) {
  const { material, colour } = value
  const [otherColour, chooseOther] = useState(() => !!colour && !Object.hasOwn(colours, colour))
  let chosenColour = colour
  if (otherColour) chosenColour = 'Other'
  return (
    <>
      <label className="slip-field">
        <span>
          <Icon name="filament" />
          Filament
        </span>
        <select
          name="material"
          value={material}
          onChange={(e) => change({ material: e.target.value, colour })}
        >
          {!material && <option value="">Pick one</option>}
          {materialChoices(material).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <fieldset className="swatches">
        <legend>Colour{chosenColour && ' · ' + chosenColour}</legend>
        {[...Object.keys(colours), 'Other'].map((name) => (
          <label key={name} title={name} className="swatch">
            <input
              type="radio"
              name="colour"
              value={name}
              aria-label={name}
              checked={chosenColour === name}
              onChange={() => {
                chooseOther(name === 'Other')
                if (name === 'Other') change({ material, colour: '' })
                else change({ material, colour: name })
              }}
            />
            <span style={{ background: colours[name] }}>
              {name === 'Other' && <Icon name="add" />}
            </span>
          </label>
        ))}
      </fieldset>
      {otherColour && (
        <label>
          Other colour
          <input
            name="other-colour"
            value={colour}
            onChange={(event) => change({ material, colour: event.target.value })}
          />
        </label>
      )}
    </>
  )
}
