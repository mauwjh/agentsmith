---
paths:
  - "**/*.ts"
---

# General TypeScript Best Practices

## Code Quality
- Use ESLint with strict TypeScript rules
- Format code with Prettier for consistency
- Aim for meaningful variable and function names
- Keep functions small and testable

## Error Handling
- Define custom error types for domain-specific errors
- Use try-catch blocks appropriately
- Provide meaningful error messages
- Log errors with context for debugging

## Performance
- Avoid unnecessary re-renders in React components
- Use code splitting for large applications
- Optimize bundle size by analyzing dependencies
- Use async/await for asynchronous operations

## Testing
- Write unit tests for utilities and business logic
- Test React components with React Testing Library
- Aim for meaningful test coverage (>70%)
- Use descriptive test names that explain the behavior
