# What @franzenzenhofer/asanakit-library exports

Written by `npm run api:update` from the types. Do not edit.

## @franzenzenhofer/asanakit-library

1 value, 1 type

```ts
const files: readonly LibraryFile[];
interface LibraryFile {
    readonly path: string;
    readonly text: string;
}
```

## @franzenzenhofer/asanakit-library/revisions

1 value, 0 types

```ts
const revisionPath: (hash: string) => string;
```

## @franzenzenhofer/asanakit-library/node

2 values, 0 types

```ts
const findRevision: (hash: string) => Promise<string | undefined>;
const getRevision: (hash: string) => Promise<string>;
```

## @franzenzenhofer/asanakit-library/poses/*

Files, not a module: ./poses/*

## @franzenzenhofer/asanakit-library/revisions/*

Files, not a module: ./revisions/*
