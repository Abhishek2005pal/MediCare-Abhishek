import { Link } from 'react-router-dom'
import Button from '../components/Button'

export default function NotFoundPage() {
  return (
    <main className="message-page">
      <div className="message-code">404</div>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist.</p>
      <Button as={Link} to="/" variant="primary">Return to dashboard</Button>
    </main>
  )
}
