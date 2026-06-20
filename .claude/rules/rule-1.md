---
paths:
  - "**/*.{ts,tsx}"
---

# React TypeScript Code Standards

## Component Structure
- Use functional components with React hooks
- Prefer TypeScript interfaces for props over PropTypes
- Export components as named exports for better tree-shaking
- Keep components focused on a single responsibility

## Type Safety
- Always type component props explicitly
- Use `React.FC<Props>` or function signature for component typing
- Avoid `any` types; use `unknown` with proper type guards when needed
- Define types in separate `.types.ts` files for larger components

## Hooks Best Practices
- Use `useCallback` for event handlers passed to child components
- Use `useMemo` only for expensive computations
- Keep hook dependencies arrays accurate
- Custom hooks should follow naming convention `use*`

## File Organization
- Components in `src/components` directory
- Utilities in `src/utils` with typed exports
- Types in `src/types` or colocated `.types.ts` files
- Constants in `src/constants`
