import { useState } from 'react'
import { lookColours, type Look } from '../../domains/workshop.domain.ts'
import { squarePicture } from '../../client.ts'
import { Icon } from './Icon.tsx'
import { ProjectIcon, projectIcons } from './ProjectIcon.tsx'

export function IconPicker({ look, change }: { look: Look; change: (next: Look) => void }) {
  const [error, report] = useState('')
  async function usePicture(file?: File) {
    if (!file) return
    try {
      report('')
      change({ ...look, picture: await squarePicture(file) })
    } catch {
      report('That picture can’t be opened. Try a JPG or PNG.')
    }
  }
  return (
    <div className="icon-picker">
      <fieldset className="icon-colours">
        <legend>Colour</legend>
        {lookColours.map((colour) => (
          <label key={colour} title={colour}>
            <input
              type="radio"
              name="icon-colour"
              aria-label={colour}
              checked={!look.picture && look.colour === colour}
              onChange={() => change({ icon: look.icon, colour })}
            />
            <span className="project-icon" data-colour={colour} />
          </label>
        ))}
      </fieldset>
      <fieldset className="icon-choices">
        <legend>Icon</legend>
        {Object.entries(projectIcons).map(([icon, drawing]) => (
          <label key={icon} title={drawing.label}>
            <input
              type="radio"
              name="icon"
              aria-label={drawing.label}
              checked={!look.picture && look.icon === icon}
              onChange={() => change({ icon, colour: look.colour })}
            />
            <ProjectIcon look={{ icon, colour: look.colour }} />
          </label>
        ))}
      </fieldset>
      <label className="tile icon-photo" data-state="empty">
        <Icon name="photo" />
        Use a photo
        <input
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            void usePicture(file)
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
