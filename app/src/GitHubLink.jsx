import Icon from './Common/Icon'

export default function GitHubLink ({ className = '' }) {
  return (
    <div className={className}>
      <span>
        <a
          target="_blank"
          rel="noreferrer"
          href="https://github.com/lucastxw/keymap-editor"
        >
          <Icon collection="brands" name="github" /> lucastxw/keymap-editor
        </a>
      </span>
      <span>•</span>
      <span>
        Forked from{' '}
        <a
          target="_blank"
          rel="noreferrer"
          href="https://github.com/nickcoutsos/keymap-editor"
        >
          nickcoutsos/keymap-editor
        </a>{' '}
        by Nick Coutsos (MIT)
      </span>
      <span>•</span>
      <span>
        ZMK keycodes &amp; behaviors from{' '}
        <a
          target="_blank"
          rel="noreferrer"
          href="https://zmk.dev"
        >
          ZMK Firmware
        </a>{' '}
        (MIT)
      </span>
    </div>
  )
}
