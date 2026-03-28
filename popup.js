// popup.js - 扩展弹窗逻辑

(function() {
  console.log('popup.js loaded');
  
  document.addEventListener('DOMContentLoaded', function() {
    console.log('popup.js DOMContentLoaded');
  
  const downloadBtn = document.getElementById('downloadBtn');
  const status = document.getElementById('status');
  const progressContainer = document.getElementById('progressContainer');
  const progress = document.getElementById('progress');
  const progressText = document.getElementById('progressText');
  const includeVideo = document.getElementById('includeVideo');
  const includeAllImages = document.getElementById('includeAllImages');
  const enableUpscale = document.getElementById('enableUpscale');

  downloadBtn.addEventListener('click', async function() {
    console.log('Download button clicked');
    
    try {
      // 获取当前活动标签页
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      console.log('Tabs query result:', tabs);
      
      if (!tabs || tabs.length === 0) {
        status.textContent = '❌ 无法获取当前页面信息';
        status.className = 'status error';
        return;
      }
      
      const tab = tabs[0];
      console.log('Active tab:', tab.url, 'tabId:', tab.id);
      
      if (!tab || !tab.url) {
        status.textContent = '❌ 无法获取当前页面信息';
        status.className = 'status error';
        return;
      }

      // 检查是否是支持的协议
      if (!tab.url.startsWith('http://') && !tab.url.startsWith('https://')) {
        status.textContent = '❌ 仅支持 HTTP/HTTPS 页面';
        status.className = 'status error';
        return;
      }

      // 更新UI状态
      downloadBtn.disabled = true;
      status.textContent = '🔍 正在扫描页面资源...';
      status.className = 'status';
      progressContainer.style.display = 'block';
      progress.style.width = '0%';
      progressText.textContent = '0%';

      console.log('Sending message to content script...');
      console.log('Tab ID:', tab.id);
      console.log('Tab URL:', tab.url);
      
      // 向内容脚本发送消息获取资源
      chrome.tabs.sendMessage(tab.id, {
        action: 'getResources',
        options: {
          includeVideo: includeVideo.checked,
          includeAllImages: includeAllImages.checked
        }
      }, async function(response) {
        console.log('sendMessage callback called');
        console.log('Response:', response);
        console.log('lastError:', chrome.runtime.lastError);
        
        if (chrome.runtime.lastError) {
          console.error('Message error:', chrome.runtime.lastError.message);
          status.textContent = `❌ 错误: ${chrome.runtime.lastError.message}`;
          status.className = 'status error';
          downloadBtn.disabled = false;
          progressContainer.style.display = 'none';
          return;
        }
        
        console.log('Resources result:', response);
        
        if (!response || !response.resources || response.resources.length === 0) {
          status.textContent = '❌ 未找到任何图片或音频资源';
          status.className = 'status error';
          downloadBtn.disabled = false;
          progressContainer.style.display = 'none';
          return;
        }

        // 开始下载和打包
        status.textContent = `✅ 找到 ${response.resources.length} 个资源，开始下载...`;
        
        try {
          // 使用JSZip创建ZIP文件
          const zip = new JSZip();
          
          // 下载所有文件并更新进度条
          for (let i = 0; i < response.resources.length; i++) {
            const resource = response.resources[i];
            try {
              let blob = await downloadFile(resource.url);
              let fileName = resource.name || `file_${i}`;
              
              // 检查是否为图像且启用了高清化
              if (enableUpscale.checked && isImageResource(resource)) {
                status.textContent = `🔄 处理中: 高清化图片 ${i + 1}/${response.resources.length}`;
                try {
                  const upscaledBlob = await upscaleImageBlob(blob);
                  if (upscaledBlob && upscaledBlob !== blob) {
                    blob = upscaledBlob;
                    // 修改文件名以标识高清化
                    const ext = getFileExtension(fileName);
                    const nameWithoutExt = fileName.replace(/\.[^/.]+$/, '');
                    fileName = `${nameWithoutExt}_upscaled.${ext}`;
                    console.log(`Image upscaled: ${fileName}`);
                  }
                } catch (upscaleError) {
                  console.error(`Failed to upscale image ${resource.url}:`, upscaleError);
                  // 继续使用原始图像
                }
              }
              
              zip.file(fileName, blob);
              console.log(`Downloaded ${i + 1}/${response.resources.length}: ${fileName}`);
              
              // 更新进度条
              const progressPercent = ((i + 1) / response.resources.length) * 100;
              progress.style.width = `${progressPercent}%`;
              progressText.textContent = `${Math.round(progressPercent)}%`;
            } catch (error) {
              console.error(`Failed to download ${resource.url}:`, error);
            }
          }
          
          // 生成ZIP文件
          console.log('Generating ZIP...');
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          console.log('ZIP generated, size:', zipBlob.size);
          
          // 获取页面域名作为文件夹名
          let folderName = 'resources';
          try {
            const urlObj = new URL(tab.url);
            folderName = urlObj.hostname.replace(/[^a-zA-Z0-9]/g, '_');
          } catch (e) {
            console.error('Error getting folder name:', e);
          }
          
          // 触发下载
          const zipFileName = `${folderName}_resources_${Date.now()}.zip`;
          console.log('ZIP file name:', zipFileName);
          downloadZipFile(zipBlob, zipFileName);
          status.textContent = `✅ 下载完成！已打包 ${response.resources.length} 个文件`;
          status.className = 'status success';
        } catch (error) {
          console.error('ZIP creation error:', error);
          status.textContent = `❌ 错误: ${error.message}`;
          status.className = 'status error';
        }
        
        downloadBtn.disabled = false;
        progressContainer.style.display = 'none';
      });
      
      console.log('sendMessage called successfully');
    } catch (error) {
      console.error('Error:', error);
      status.textContent = `❌ 错误: ${error.message}`;
      status.className = 'status error';
      downloadBtn.disabled = false;
      progressContainer.style.display = 'none';
    }
  });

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

    // 触发ZIP文件下载
    function downloadZipFile(blob, fileName) {
      console.log('Downloading ZIP file:', fileName);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    // 检查是否为图像资源
    function isImageResource(resource) {
      const imageTypes = ['image', 'background', 'css-image'];
      return imageTypes.includes(resource.type);
    }

    // 获取文件扩展名（移除查询参数和哈希）
    function getFileExtension(filename) {
      // 移除查询参数和哈希
      const cleanName = filename.split('?')[0].split('#')[0];
      
      // 获取扩展名
      const parts = cleanName.split('.');
      if (parts.length > 1) {
        const ext = parts.pop().toLowerCase();
        // 验证扩展名是否有效（只包含字母数字，长度合理）
        if (/^[a-zA-Z0-9]+$/.test(ext) && ext.length <= 10) {
          return ext;
        }
      }
      
      // 默认扩展名
      return 'jpg';
    }

    // 高清化图像Blob
    async function upscaleImageBlob(blob) {
      try {
        // 检查是否为支持的图像类型
        const mimeType = blob.type;
        const supportedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/bmp'];
        
        if (!supportedTypes.includes(mimeType.toLowerCase())) {
          console.log(`Image type ${mimeType} not supported for upscaling`);
          return blob;
        }

        console.log(`Upscaling image: ${mimeType}, size: ${blob.size} bytes`);
        
        // 创建Image对象
        return new Promise((resolve, reject) => {
          const img = new Image();
          const url = URL.createObjectURL(blob);
          
          img.onload = async () => {
            try {
              // 创建canvas
              const canvas = document.createElement('canvas');
              canvas.width = img.width;
              canvas.height = img.height;
              
              const ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0);
              
              // 检查图像大小是否适合高清化
              if (img.width > 2000 || img.height > 2000) {
                console.log(`Image too large for upscaling: ${img.width}x${img.height}`);
                URL.revokeObjectURL(url);
                resolve(blob);
                return;
              }
              
              // 使用简单的双线性插值进行放大（2倍）
              const upscaleCanvas = document.createElement('canvas');
              upscaleCanvas.width = img.width * 2;
              upscaleCanvas.height = img.height * 2;
              
              const upscaleCtx = upscaleCanvas.getContext('2d');
              
              // 设置图像平滑
              upscaleCtx.imageSmoothingEnabled = true;
              upscaleCtx.imageSmoothingQuality = 'high';
              
              // 绘制放大后的图像
              upscaleCtx.drawImage(img, 0, 0, upscaleCanvas.width, upscaleCanvas.height);
              
              // 转换为Blob
              upscaleCanvas.toBlob((upscaledBlob) => {
                URL.revokeObjectURL(url);
                if (upscaledBlob) {
                  console.log(`Upscale successful: ${img.width}x${img.height} -> ${upscaleCanvas.width}x${upscaleCanvas.height}`);
                  resolve(upscaledBlob);
                } else {
                  reject(new Error('Failed to create upscaled blob'));
                }
              }, mimeType, 0.95);
              
            } catch (error) {
              URL.revokeObjectURL(url);
              reject(error);
            }
          };
          
          img.onerror = (error) => {
            URL.revokeObjectURL(url);
            reject(new Error('Failed to load image: ' + error));
          };
          
          img.src = url;
        });
        
      } catch (error) {
        console.error('Error in upscaleImageBlob:', error);
        return blob; // 返回原始图像
      }
    }
  });
})();
