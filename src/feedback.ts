/** Where feedback goes: the app's GitHub Discussions. */
const REPO = 'chetan-satpute/dsa-canvas';
/**
 * The discussion category new feedback lands in. Its form, in
 * .github/DISCUSSION_TEMPLATE/feedback.yml, asks the questions.
 */
const CATEGORY = 'feedback';

/** A link that opens a new discussion in `repo`'s `category`. */
export function feedbackUrl(repo: string, category: string): string {
  const url = new URL(`https://github.com/${repo}/discussions/new`);
  url.searchParams.set('category', category);
  return url.toString();
}

/** Where the app's feedback links go. */
export const FEEDBACK_URL = feedbackUrl(REPO, CATEGORY);
