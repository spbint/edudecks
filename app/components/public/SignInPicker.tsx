import s from "./products.module.css";

// Start a fresh, private document. Workspace selection follows authentication.
export default function SignInPicker() {
  return <a href="/login" className={s.btn + " " + s.line}>Sign in</a>;
}
