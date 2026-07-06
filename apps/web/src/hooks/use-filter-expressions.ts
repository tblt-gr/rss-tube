import { useEffect, useRef, useState } from 'react'

const includesInsensitive = (list: string[], value: string) =>
  list.some((e) => e.toLowerCase() === value.toLowerCase())

export function useFilterExpressions(initial: string[] = []) {
  const [expressions, setExpressions] = useState<string[]>(initial)
  const [expressionInput, setExpressionInput] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isAdding) inputRef.current?.focus()
  }, [isAdding])

  const addExpression = () => {
    const trimmed = expressionInput.trim()
    setExpressionInput('')
    if (!trimmed || includesInsensitive(expressions, trimmed)) return
    setExpressions((prev) => [...prev, trimmed])
  }

  const removeExpression = (expr: string) => {
    setExpressions((prev) => prev.filter((e) => e !== expr))
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addExpression()
    }
  }

  const handleBlur = () => {
    addExpression()
    setIsAdding(false)
  }

  const resolveExpressions = () => {
    const trimmed = expressionInput.trim()
    return trimmed && !includesInsensitive(expressions, trimmed)
      ? [...expressions, trimmed]
      : expressions
  }

  const canSubmit = expressions.length > 0 || expressionInput.trim().length > 0

  return {
    expressions,
    expressionInput,
    setExpressionInput,
    isAdding,
    setIsAdding,
    inputRef,
    addExpression,
    removeExpression,
    handleKeyDown,
    handleBlur,
    resolveExpressions,
    canSubmit,
  }
}
