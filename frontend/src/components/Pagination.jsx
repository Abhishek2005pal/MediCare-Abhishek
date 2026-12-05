import Button from './Button'

export default function Pagination({
  page,
  totalPages,
  onPageChange,
  className = '',
}) {
  const pages = Math.max(1, totalPages || 1)

  return (
    <nav className={`pagination ${className}`.trim()} aria-label="Pagination">
      <span>Page {page} of {pages}</span>
      <div className="pagination-actions">
        <Button
          variant="outline"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pages}
        >
          Next
        </Button>
      </div>
    </nav>
  )
}
