import { Icon } from './Icon.tsx'

export function Steps() {
  return (
    <ol className="steps">
      <li>
        <b>1</b>
        <Icon name="idea" />
        Idea
      </li>
      <li>
        <b>2</b>
        <Icon name="queue" />
        Queue
      </li>
      <li>
        <b>3</b>
        <Icon name="star" />
        Print
      </li>
    </ol>
  )
}
