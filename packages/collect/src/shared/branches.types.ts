/** A branch as listed by a platform: its name, its newest commit and when that was committed. */
export interface BranchTip {
  name: string;
  sha: string;
  date: string;
}

/** The head of a merged pull or merge request: what it holds was already delivered, also after a squash or a rebase. */
export interface MergedHead {
  /** Source branch, when it is a branch of this repository. */
  branch: string | null;
  sha: string;
  intoDefault: boolean;
}

/** What of a commit tells whether the same work was already counted. */
export interface Work {
  sha: string;
  parents: string[];
  author: string;
  authored?: string;
  message: string;
}
