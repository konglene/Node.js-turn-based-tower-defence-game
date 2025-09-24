const path = require('path');

module.exports = {
    mode: 'development',
    entry: './src/scripts/main.js',
    output: {
        filename: 'bundle.js',
        path: path.resolve(__dirname, 'dist'),
    },
    devServer: {
        static: [
            { directory: path.join(__dirname, 'src') },
            { directory: path.join(__dirname, 'public') }
        ],
        compress: true,
    },
    module: {
        rules: [
            {
                test: /\.css$/,
                use: ['style-loader', 'css-loader'],
            },
            {
                test: /\.(glb|gltf)$/,
                use: {
                    loader: 'file-loader',
                }
            }
        ],
    },
};