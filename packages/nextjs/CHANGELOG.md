# Changelog

## [Unreleased]

### Changed - BREAKING

- **Refactored to use direct storage adapter access** instead of HTTP fetch
  - All server components now require `storage` and `tasks` props
  - All server functions require `storage` parameter
  - Eliminates HTTP overhead for ~50% performance improvement
  - Server actions still use HTTP to trigger executor properly

### Migration Guide

**Before:**
```typescript
<Dashboard />
```

**After:**
```typescript
import { storage } from "@/lib/maintenance/storage";
import { taskRegistry } from "@/lib/maintenance/registry";

<Dashboard 
  storage={storage} 
  tasks={taskRegistry.getTasks()} 
/>
```

This pattern applies to all server components:
- `Dashboard`
- `TaskDetail`
- `RunDetail`
- All primitives (`DashboardPrimitive`, `TaskDetailPrimitive`, `RunDetailPrimitive`)

### Added

- React 19 type support
- Direct storage adapter access for better performance
- Comprehensive stats calculation from storage

### Fixed

- Removed HTTP fetch dependency for server components
- Improved type safety with direct storage access

