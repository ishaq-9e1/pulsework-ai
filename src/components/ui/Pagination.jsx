import { Button } from "./Button";
export default function Pagination({ page, pages, total, onPage }) {
  return <nav className="pagination-bar" aria-label="Pagination">
    <span>{total || 0} records · Page {page} of {pages || 1}</span>
    <div className="row-actions"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={page >= (pages || 1)} onClick={() => onPage(page + 1)}>Next</Button></div>
  </nav>;
}
