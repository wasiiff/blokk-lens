"use client"

import { useEffect, useState } from "react"
import EnhancedSearchInput from "@/components/ui/enhanced-search-input"
import { useDebounce } from "@/lib/hooks/useDebounce"

interface SearchContainerProps {
  onSearchChange: (query: string) => void
  className?: string
}

export default function SearchContainer({ onSearchChange, className }: SearchContainerProps) {
  const [text, setText] = useState("")
  const query = useDebounce(text.trim(), 350)

  useEffect(() => {
    onSearchChange(query)
  }, [query, onSearchChange])

  return <EnhancedSearchInput value={text} onChange={setText} label="Search coins" className={className} />
}
