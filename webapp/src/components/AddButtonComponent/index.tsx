import { Button } from "../UIComponent/UI"
import addIcon from '../../assets/add-icon.svg'

type AddButtonProps = {
  variant?: "dark" | "light" | "red" ,
  color?: string,
  onClick: () => void
}

export function AddButton({
  variant = 'dark',
  color,
  onClick
}: AddButtonProps) {
  return (
    <Button
      variant={variant}
      color={color}
      aria-label="Add button"
      onClick={onClick}
    >
      <img src={addIcon} alt="" />
    </Button>
  )
}