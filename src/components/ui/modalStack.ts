// Tracks open dialogs so Esc only closes the top-most one and global shortcuts pause while a dialog is open.
const stack: string[] = []

export const pushModal = (id: string) => stack.push(id)
export const popModal = (id: string) => {
  const i = stack.lastIndexOf(id)
  if (i >= 0) stack.splice(i, 1)
}
export const isTopModal = (id: string) => stack[stack.length - 1] === id
export const anyModalOpen = () => stack.length > 0
