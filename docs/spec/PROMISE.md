# What asanakit promises for your files

A pose or a sheet is a text file, and it is yours. This page says what you can rely on. The first half is for everybody,
the second for programmers. Tests hold asanakit to every promise. What is only advice says so.

## For everybody

**A file says which version of the format it is written in.** That is the number in its line `asanakit: 4`. A release of
asanakit reads one version and no other.

**A file in another version is refused as a whole.** Nothing of it is drawn, and the message names both versions:

```text
this file is format 3, this asanakit reads format 4
```

**Nothing is converted, dropped or guessed in silence.** A command never changes the file it reads, also not when
the name you give for the output leads to that file: that is an error. A word that asanakit
does not know is an error that names the line.

**The same file gives the same picture.** With the same release, the command line draws it the same on another computer
too. We test that on a Mac and on Linux, not on Windows. Only a figure that settles on the floor (`--settle`) may differ.
A newer release may draw a pose better, and then the picture changes.

**A sheet does not swap a pose behind your back.** Your sheet carries its poses or names the exact version of each.
When that version cannot be found, you get an error and no other drawing. Every version of a bundled pose that was published
in format 4 is kept, so a sheet stays as it was made for as long as this is the version of the format.

### When a new version of the format comes

Your old file stays good, and nobody changes it. This is what to do:

1. Keep the file as it is.
2. To draw it as before, use a release that reads its version. Release 0.5.0, for example, reads format 2:
   `npx @franzenzenhofer/asanakit@0.5.0 render my.pose.yaml -o my.svg`
3. To use it in the new release, change it by hand. The [changelog](../../CHANGELOG.md) says which release began the new
   version and what to change in a file. There is no converter.

Step 2 is advice, not a promise: old releases are kept by npm, not by us. The Studio on the web is always one release,
so it cannot open files of an older version.

## For programmers

The format itself is defined in [format-v4.md](format-v4.md).

**Version.** The version is checked before everything else. A wrong one is the only problem reported, with the code
`wrong-version`, the version found in `received` and the one that is read in `allowed`. In a file with several documents
the first one decides for the whole file.

**Schemas.** The first release that carries a schema publishes it, and from then on the file never changes. Any change
of it, also a new optional field, another limit or another default, is a new version of the format, with new files beside
the old ones. [published-schemas.json](published-schemas.json) lists the published files with their hashes. A schema that
is not on the list, and the format it describes, may still change.

**Hash.** In a published version, the content hash of a document never changes. It is the same on every machine, and it
does not depend on the order of the keys, on defaults that are written out, or on how a joint is spelled.

**Old drawings.** Within one version of the format, the file of a version of a bundled pose is never changed and never taken away once a
release has it. A new version of the format starts with the poses as they are then: older sheets cannot be read there, so nothing could
ask for the older drawings.
`getRevision(hash)` gives its text. A sheet, and a variation in a file of its own, are drawn with exactly the version that their hash
names. When it is not there, that is an error, and no other version takes its place.

**Keys of your own.** A key that starts with `x-` is never read. It is kept, with its value, when asanakit writes the
document again, also when a sheet is packed with its poses or with pins. Only a share link of the Studio leaves them out.

**Writing.** A document that asanakit reads and writes again keeps its content, its hash and its figure. Comments and layout are
lost, and values equal to their default are left out. Numbers are rounded to 6 decimals already when they are read, so the
figure you see is the one in the file.

**Output.** For one file, one release and the same options:

| Output | On one machine | On another machine |
|---|---|---|
| SVG, PNG | the same bytes | the same bytes |
| PDF | the same bytes | the same bytes |
| GLB | the same bytes | the same scene; its numbers differ by at most 0.00001 |
| anything settled by physics (`--settle`) | the same | no promise |

The last column is checked with stored hashes of pictures and models of the bundled poses and sheets, in Node on Linux
(x86-64) and on a Mac (ARM). Windows and browsers are not compared. For other kinds of output there is no promise.
