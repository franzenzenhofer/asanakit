// The coverage table of istanbul, one row per folder. The row per file is left
// out so that a test run stays readable; coverage/index.html has every file.
// CommonJS because istanbul loads reporters with require().
const TextReport = require('istanbul-reports/lib/text');

class FolderTable extends TextReport {
  onDetail() {}
}

module.exports = FolderTable;
