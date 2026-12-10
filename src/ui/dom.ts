export function button(label: string, action: string, options: { disabled?: boolean; classes?: string; title?: string } = {}) {
  const element = document.createElement('button')
  element.type = 'button'
  element.dataset.action = action
  element.textContent = label
  if (options.disabled) element.disabled = true
  if (options.classes) element.className = options.classes
  if (options.title) {
    element.title = options.title
    element.setAttribute('aria-label', options.title)
  }
  return element
}

export function node<K extends keyof HTMLElementTagNameMap>(tag: K, classes?: string, value?: string) {
  const element = document.createElement(tag)
  if (classes) element.className = classes
  if (value) element.textContent = value
  return element
}

export function field(label: string, select: HTMLSelectElement | HTMLInputElement) {
  const element = node('label', 'field')
  element.append(node('span', undefined, label), select)
  return element
}
