// funkfinger.com is built from src/ into _site/. The privacy policy, terms
// and support pages are markdown; _includes/page.njk is the page around them.
export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy('src/site.css');
  eleventyConfig.addPassthroughCopy('src/bingo/icon.png');
}

export const config = {
  dir: { input: 'src', output: '_site' },
  // The pages' words are written as they are read: nothing in a markdown or
  // HTML file is run as a template.
  markdownTemplateEngine: false,
  htmlTemplateEngine: false,
};
