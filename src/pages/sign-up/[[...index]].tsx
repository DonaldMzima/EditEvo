import { SignUp } from '@clerk/nextjs'
import { AuthShell } from '@/components/AuthShell'

export default function SignUpPage() {
  return <AuthShell><SignUp path="/sign-up" signInUrl="/sign-in" fallbackRedirectUrl="/editor" /></AuthShell>
}
