import { useState } from "react"

import { Pagination } from "@/components/navigation/pagination"

export default function PaginationExample() {
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(25)

  return (
    <div className="w-full rounded-lg border bg-card px-5 py-3">
      <Pagination
        page={page}
        pageSize={size}
        total={132}
        noun="lines"
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setSize(s)
          setPage(1)
        }}
      />
    </div>
  )
}
