import { Link } from 'react-router-dom'
import Button from '../components/Button'

export default function ForbiddenPage() {
  return (
    <main className="message-page">
      <div className="message-code">403</div>
      <h1>Not authorized</h1>
      <p>Your account does not have permission to open this page.</p>
      <Button as={Link} to="/" variant="primary">Go to my workspace</Button>
    </main>
  )
}
