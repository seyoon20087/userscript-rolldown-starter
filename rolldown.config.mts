import babelPlugin from '@rolldown/plugin-babel';
import swcPlugin from '@rollup/plugin-swc';
import { replacePlugin } from 'rolldown/plugins';
import { isAbsolute, relative, resolve } from 'node:path';
import { readPackageUp, type NormalizedReadResult } from 'read-package-up';
import { defineConfig, type InputOptions } from 'rolldown';
import postcssPlugin from 'rollup-plugin-postcss';
import userscript from 'rollup-plugin-userscript';
//import { minify as swcMinifyPlugin } from 'rollup-plugin-swc-minify';

const { packageJson } = (await readPackageUp()) as NormalizedReadResult;
const extensions = ['.ts', '.tsx', '.mjs', '.js', '.jsx'];

export default Object.entries({
  'awesome-script': 'src/awesome-script/index.ts',
}).map(([name, entry]) =>
  defineConfig({
    input: entry,
    resolve: {
      extensions,
    },
    // Prevent Rolldown from claiming .css as its native
    // (currently unsupported) CSS module type,
    // so rollup-plugin-postcss's JS output is used as-is.
    moduleTypes: {
      '.css': 'js',
      '.pcss': 'js',
      '.sss': 'js',
    },
    plugins: [
      postcssPlugin({
        inject: false,
        minimize: true,
      }),
      babelPlugin({
        presets: ['@babel/preset-typescript', 'babel-preset-solid'],
        exclude: 'node_modules/**',
      }),
      swcPlugin({
        swc: {
          env: {},
        },
      }),
      replacePlugin(
        {
          'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV),
        },
        {
          preventAssignment: true,
        },
      ),
      //swcMinifyPlugin(),
      userscript((meta) =>
        meta.replace(
          'process.env.AUTHOR',
          typeof packageJson.author === 'string'
            ? packageJson.author
            : (packageJson.author?.name ?? ''),
        ),
      ),
    ],
    external: defineExternal(['@violentmonkey/ui', '@violentmonkey/dom']),
    output: {
      format: 'iife',
      file: `dist/${name}.user.js`,
      globals: {
        '@violentmonkey/dom': 'VM',
        '@violentmonkey/ui': 'VM',
      },
      // This option must be set to false,
      // otherwise comments needed for userscript are removed.
      // (If you want a minified version,
      // install rollup-plugin-swc-minify or @rollup/plugin-terser
      // and add one of those plugins before the 'userscript' plugin)
      minify: false,
    },
  }),
);

function defineExternal(
  externals: (string | RegExp | ((id: string) => boolean))[],
): InputOptions['external'] {
  return (id) =>
    externals.some((pattern) => {
      if (typeof pattern === 'function') return pattern(id);
      if (pattern instanceof RegExp) return pattern.test(id);
      if (isAbsolute(pattern))
        return !relative(pattern, resolve(id)).startsWith('..');
      return id === pattern || id.startsWith(pattern + '/');
    });
}
