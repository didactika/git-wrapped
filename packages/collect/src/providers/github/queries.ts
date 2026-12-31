export const COMMITS_Q = `query($owner:String!,$name:String!,$after:String,$since:GitTimestamp,$author:CommitAuthor){
  repository(owner:$owner,name:$name){
    defaultBranchRef{ target{ ... on Commit{ history(first:100,after:$after,since:$since,author:$author){
      pageInfo{hasNextPage endCursor}
      nodes{ oid committedDate additions deletions changedFilesIfAvailable message parents{totalCount} author{ name user{login} } }
    } } } }
  }
}`;

// By update date: an old PR with a recent review or merge is among the first.
export const PULLS_Q = `query($owner:String!,$name:String!,$after:String){
  repository(owner:$owner,name:$name){
    pullRequests(first:50,after:$after,orderBy:{field:UPDATED_AT,direction:DESC}){
      pageInfo{hasNextPage endCursor}
      nodes{ number createdAt updatedAt mergedAt closedAt state additions deletions author{login}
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
