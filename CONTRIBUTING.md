# Contributing to blockvekoz

Thanks for wanting to help. You can contribute by reporting bugs, suggesting features, improving the docs, or sending code.

Languages: issues and pull requests can be written in English or Portuguese.

## Before you start

- For small fixes (typos, a broken button, a clear bug), open a pull request directly.
- For larger changes (new blocks, changes to the JSON format, new generated files), open an issue first to discuss the design. This avoids wasted work.
- Check existing issues before creating a new one.

## Development setup

The editor is a static site: plain HTML, CSS and JavaScript, with Google Blockly loaded from a CDN. There is no build step.

1. Fork the repository and clone your fork.
2. Serve the folder with any static server (for example, `python -m http.server`) and open it in the browser.

## Guidelines

- Use plain HTML, CSS and JavaScript. Please do not add frameworks or build tools without discussing it first.
- Keep changes focused. One pull request should solve one problem.
- Any change to the JSON format, to the blocks, or to the validation rules must update the project's internal documentation in the same change.
- Do not commit secrets, `.env` files, or real database credentials.

## Commits and the Developer Certificate of Origin

Every commit must be signed off, to confirm that you have the right to submit it. Use the `-s` flag:

    git commit -s -m "Short description of the change"

This adds a `Signed-off-by` line with your name and email, as described in the Developer Certificate of Origin (https://developercertificate.org).

## Pull request process

1. Create a branch from `main` with a descriptive name (for example, `fix/dependencies-list`).
2. Describe what changed and why, and link the related issue, if there is one.
3. Keep the pull request small enough to review in one sitting.
4. Be patient and respectful during review. Requests for changes are normal.

## License of contributions

By submitting a contribution, you agree that it is licensed under the GNU Affero General Public License v3.0, the same license as the project.

## Code of conduct

This project follows the Code of Conduct in CODE_OF_CONDUCT.md. By participating, you agree to follow it.

## Security issues

Do not open a public issue for security problems. See SECURITY.md.