const COMMIT_FIELDS =
  'oid committedDate authoredDate additions deletions changedFilesIfAvailable message parents(first:10){totalCount nodes{oid}} author{ name user{login} }';

export const COMMITS_Q = `query($owner:String!,$name:String!,$after:String,$since:GitTimestamp,$author:CommitAuthor){
  repository(owner:$owner,name:$name){
    defaultBranchRef{ target{ ... on Commit{ history(first:100,after:$after,since:$since,author:$author){
      pageInfo{hasNextPage endCursor}
      nodes{ ${COMMIT_FIELDS} }
    } } } }
  }
}`;

export const BRANCHES_Q = `query($owner:String!,$name:String!,$after:String){
  repository(owner:$owner,name:$name){
    defaultBranchRef{ name }
    refs(refPrefix:"refs/heads/",first:100,after:$after){
      pageInfo{hasNextPage endCursor}
      nodes{ name target{ ... on Commit{ oid committedDate } } }
    }
  }
}`;

// What a branch has that the default one does not.
export const COMPARE_Q = `query($owner:String!,$name:String!,$base:String!,$head:String!,$after:String){
  repository(owner:$owner,name:$name){
    ref(qualifiedName:$base){ compare(headRef:$head){ aheadBy commits(first:100,after:$after){
      pageInfo{hasNextPage endCursor}
      nodes{ ${COMMIT_FIELDS} }
    } } }
  }
}`;

// For a branch without common history with the default one, which cannot be compared.
export const BRANCH_HISTORY_Q = `query($owner:String!,$name:String!,$head:String!,$after:String,$since:GitTimestamp){
  repository(owner:$owner,name:$name){
    ref(qualifiedName:$head){ target{ ... on Commit{ history(first:100,after:$after,since:$since){
      pageInfo{hasNextPage endCursor}
      nodes{ ${COMMIT_FIELDS} }
    } } } }
  }
}`;

// By update date: an old PR with a recent review or merge is among the first.
export const PULLS_Q = `query($owner:String!,$name:String!,$after:String){
  repository(owner:$owner,name:$name){
    pullRequests(first:50,after:$after,orderBy:{field:UPDATED_AT,direction:DESC}){
      pageInfo{hasNextPage endCursor}
      nodes{ number createdAt updatedAt mergedAt closedAt state additions deletions author{login}
        headRefName headRefOid baseRefName headRepository{nameWithOwner}
        reviews(first:100){ pageInfo{hasNextPage endCursor} nodes{ author{login} submittedAt state } } }
    }
  }
}`;

export const REVIEWS_Q = `query($owner:String!,$name:String!,$number:Int!,$after:String){
  repository(owner:$owner,name:$name){
    pullRequest(number:$number){ reviews(first:100,after:$after){ pageInfo{hasNextPage endCursor} nodes{ author{login} submittedAt state } } }
  }
}`;

export const ISSUES_Q = `query($owner:String!,$name:String!,$after:String){
  repository(owner:$owner,name:$name){
    issues(first:100,after:$after,orderBy:{field:UPDATED_AT,direction:DESC}){
      pageInfo{hasNextPage endCursor}
      nodes{ number createdAt updatedAt closedAt author{login} }
    }
  }
}`;
