// background.js - 后台服务脚本

console.log('background.js loaded');

// 下载文件并返回Blob
async function downloadFile(url) {
  try {
    console.log('Downloading file:', url);
    const response = await fetch(url, {
      mode: 'cors',
      credentials: 'omit'
    });
    
    console.log('Download response status:', response.status);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const blob = await response.blob();
    console.log('Downloaded blob size:', blob.size);
    return blob;
  } catch (error) {
    console.error('Download error:', error);
    throw error;
  }
}

// 监听来自popup的消息
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  console.log('background.js - Received message:', request.action);
  console.log('Sender:', sender);
  console.log('Request:', request);
  
  if (request.action === 'downloadAndZip') {
    const { resources, pageUrl } = request;
    
    if (!resources || resources.length === 0) {
      console.log('No resources to download');
      sendResponse({ success: false, error: 'No resources to download' });
      return true;
    }
    
    console.log('background.js - Resources count:', resources.length);
    
    // 下载所有文件并创建ZIP
    downloadAndZip(resources, pageUrl)
      .then(result => {
        console.log('background.js - ZIP created:', result);
        // 返回ZIP blob到popup
        sendResponse({ success: true, count: result.count, zipBlob: result.zipBlob, folderName: result.folderName });
      })
      .catch(error => {
        console.error('background.js - ZIP creation error:', error);
        sendResponse({ success: false, error: error.message });
      });
    
    return true; // 保持消息通道开放
  }
  
  return true; // 保持消息通道开放
});

// 下载并创建ZIP
async function downloadAndZip(resources, pageUrl) {
  try {
    console.log('background.js - Starting ZIP creation...');
    
    // 使用JSZip
    const JSZip = window.JSZip;
    if (!JSZip) {
      throw new Error('JSZip is not loaded');
    }
    console.log('background.js - JSZip loaded:', typeof JSZip);
    
    const zip = new JSZip();
    
    // 获取页面域名作为文件夹名
    let folderName = 'resources';
    try {
      const urlObj = new URL(pageUrl);
      folderName = urlObj.hostname.replace(/[^a-zA-Z0-9]/g, '_');
      console.log('Folder name:', folderName);
    } catch (e) {
      console.error('Error getting folder name:', e);
      // 忽略错误
    }
    
    let downloadedCount = 0;
    
    // 下载所有文件
    for (const resource of resources) {
      try {
        const blob = await downloadFile(resource.url);
        const fileName = resource.name || `file_${downloadedCount}`;
        zip.file(fileName, blob);
        downloadedCount++;
        console.log('background.js - Downloaded:', fileName);
      } catch (error) {
        console.error('background.js - Failed to download:', resource.url, error);
      }
    }
    
    console.log('background.js - Generating ZIP...');
    // 生成ZIP文件
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    console.log('background.js - ZIP generated, size:', zipBlob.size);
    
    return { zipBlob, folderName, count: downloadedCount };
    
  } catch (error) {
    console.error('background.js - ZIP creation error:', error);
    throw error;
  }
}