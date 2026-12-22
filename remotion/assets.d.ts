// The font files the video imports. Remotion's bundler turns each into a URL, and so does Vite in tests.
declare module "*.woff2" {
  const url: string;
  export default url;
}
