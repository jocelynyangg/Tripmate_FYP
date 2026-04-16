const { BlobServiceClient } = require('@azure/storage-blob');
require('dotenv').config();

const AZURE_STORAGE_CONNECTION_STRING = process.env.AZURE_BLOB_STORAGE_URL;
const AZURE_STORAGE_CONTAINER = process.env.AZURE_STORAGE_CONTAINER;

exports.uploadBlobToAzure = async function uploadBlobToAzure(filename, file) {
    let error = '';
    try {
        const connStr = AZURE_STORAGE_CONNECTION_STRING;
        const blobServiceClient = BlobServiceClient.fromConnectionString(connStr);
        const containerClient = blobServiceClient.getContainerClient(AZURE_STORAGE_CONTAINER);

        const blobName = filename; // unique name
        const blockBlobClient = containerClient.getBlockBlobClient(blobName);

        // Upload buffer to Azure Blob
        await blockBlobClient.upload(req.file.buffer, req.file.size, {
            blobHTTPHeaders: { blobContentType: req.file.mimetype },
        });

        const blobUrl = blockBlobClient.url;
        return blobUrl;
    } catch (err) {
        error = err;
    }
    return error;
};
