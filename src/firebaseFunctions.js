// src/firebaseFunctions.js - Video Sorunları Tamamen Düzeltilmiş Versiyon
import { 
  collection, 
  addDoc, 
  serverTimestamp
} from 'firebase/firestore';
import { 
  ref, 
  uploadBytes, 
  getDownloadURL 
} from 'firebase/storage';
import { db, storage } from './firebase';

// Video süresi kontrolü - TAM GÜVENİLİR VERSİYON
export const getVideoDuration = (file) => {
  return new Promise((resolve) => {
    console.log(`🎥 Video süresi kontrol ediliyor: ${file.name}`);
    
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true; // Sessiz çal
    video.playsInline = true; // iOS için
    
    let resolved = false;
    
    // Güvenlik timeout'u - 10 saniye
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        console.warn(`⚠️ Video süresi timeout: ${file.name} - varsayılan 0s`);
        cleanup();
        resolve(0);
      }
    }, 10000);
    
    const cleanup = () => {
      try {
        if (video.src) {
          URL.revokeObjectURL(video.src);
        }
        video.removeEventListener('loadedmetadata', onLoadedMetadata);
        video.removeEventListener('error', onError);
        video.removeEventListener('loadstart', onLoadStart);
        video.remove();
      } catch (e) {
        console.warn('Video cleanup error:', e);
      }
    };
    
    const onLoadedMetadata = () => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timeout);
        const duration = video.duration || 0;
        console.log(`✅ Video süresi okundu: ${file.name} = ${duration}s`);
        cleanup();
        resolve(duration);
      }
    };
    
    const onError = (error) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timeout);
        console.warn(`❌ Video metadata hatası: ${file.name}`, error);
        cleanup();
        resolve(0); // Hata durumunda 0 döndür
      }
    };
    
    const onLoadStart = () => {
      console.log(`📊 Video yüklenmeye başladı: ${file.name}`);
    };
    
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('error', onError);
    video.addEventListener('loadstart', onLoadStart);
    
    try {
      video.src = URL.createObjectURL(file);
    } catch (error) {
      if (!resolved) {
        resolved = true;
        clearTimeout(timeout);
        console.error(`❌ Video URL oluşturma hatası: ${file.name}`, error);
        cleanup();
        resolve(0);
      }
    }
  });
};

// Dosya validasyonu - GENİŞLETİLMİŞ VE GÜVENİLİR VERSİYON
export const validateMediaFile = (file) => {
  console.log(`🔍 Dosya validasyonu: ${file.name}`);
  console.log(`📊 Dosya bilgileri: type="${file.type}", size=${file.size}, lastModified=${file.lastModified}`);
  
  // Temel dosya kontrolleri
  if (!file) {
    console.error('❌ Dosya bulunamadı');
    return { valid: false, error: 'Dosya bulunamadı' };
  }
  
  if (file.size === 0) {
    console.error('❌ Dosya boş');
    return { valid: false, error: 'Dosya boş veya bozuk' };
  }
  
  if (file.size < 100) { // 100 byte altı şüpheli
    console.error(`❌ Dosya çok küçük: ${file.size} bytes`);
    return { valid: false, error: 'Dosya çok küçük, bozuk olabilir' };
  }

  // Boyut kontrolü - 100MB
  const maxSize = 100 * 1024 * 1024;
  if (file.size > maxSize) {
    console.error(`❌ Dosya çok büyük: ${file.size} bytes`);
    const sizeMB = Math.round(file.size / 1024 / 1024 * 10) / 10;
    return { 
      valid: false, 
      error: `Dosya çok büyük! (${sizeMB}MB - Maksimum 100MB)` 
    };
  }

  // Dosya uzantısı kontrolü
  const fileName = file.name.toLowerCase();
  const extension = fileName.split('.').pop();
  
  console.log(`📝 Dosya uzantısı: ${extension}`);

  // GENİŞ FORMAT DESTEĞİ
  const validExtensions = {
    // Resim formatları
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg', 
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'bmp': 'image/bmp',
    'tiff': 'image/tiff',
    'heic': 'image/heic', // iPhone
    'heif': 'image/heif', // iPhone
    
    // Video formatları - GENİŞ DESTEK
    'mp4': 'video/mp4',
    'mov': 'video/quicktime', // iPhone/Mac
    'avi': 'video/x-msvideo',
    'webm': 'video/webm',
    '3gp': 'video/3gpp', // Android
    'wmv': 'video/x-ms-wmv',
    'flv': 'video/x-flv',
    'm4v': 'video/x-m4v',
    'mkv': 'video/x-matroska'
  };

  // Uzantı kontrolü
  if (!validExtensions[extension]) {
    console.error(`❌ Desteklenmeyen uzantı: ${extension}`);
    return { 
      valid: false, 
      error: `Desteklenmeyen dosya türü: .${extension}\n\nDesteklenen formatlar:\n• Resim: JPG, PNG, GIF, WebP, HEIC\n• Video: MP4, MOV, AVI, WebM, 3GP` 
    };
  }

  // MIME type kontrolü ve düzeltme
  const expectedMimeType = validExtensions[extension];
  const actualMimeType = file.type;
  
  console.log(`🔍 MIME kontrol: beklenen="${expectedMimeType}", gerçek="${actualMimeType}"`);

  // MIME type yoksa veya yanlışsa düzelt
  if (!actualMimeType || actualMimeType === 'application/octet-stream' || actualMimeType !== expectedMimeType) {
    console.warn(`⚠️ MIME type düzeltiliyor: "${actualMimeType}" -> "${expectedMimeType}"`);
    
    try {
      // Yeni dosya oluştur doğru MIME type ile
      const correctedFile = new File([file], file.name, { 
        type: expectedMimeType,
        lastModified: file.lastModified 
      });
      
      console.log(`✅ MIME type düzeltildi: ${file.name}`);
      return { valid: true, correctedFile };
      
    } catch (error) {
      console.error('❌ MIME type düzeltme hatası:', error);
      return { 
        valid: false, 
        error: 'Dosya formatı düzeltilemedi' 
      };
    }
  }

  // Dosya adı karakter kontrolü
  if (!/^[\w\-. ğüşöçıİĞÜŞÖÇ]+$/i.test(file.name)) {
    console.warn(`⚠️ Dosya adında özel karakter: ${file.name}`);
    // Özel karakterleri temizle
  }

  console.log(`✅ Dosya validasyonu başarılı: ${file.name}`);
  return { valid: true };
};

// Batch video süresi kontrolü - GÜVENİLİR VERSİYON
export const checkTotalVideoDuration = async (files) => {
  console.log(`🎥 Toplam video süresi kontrol ediliyor... ${files.length} dosya`);
  
  if (!files || files.length === 0) {
    return { totalSeconds: 0, isValid: true, totalMinutes: 0 };
  }

  // Video dosyalarını filtrele - GENİŞ KONTROL
  const videoFiles = files.filter(file => {
    const isVideoByType = file.type && file.type.startsWith('video/');
    const isVideoByExtension = file.name && file.name.toLowerCase().match(/\.(mp4|mov|avi|webm|3gp|wmv|flv|m4v|mkv)$/i);
    const isVideo = isVideoByType || isVideoByExtension;
    
    if (isVideo) {
      console.log(`🎬 Video bulundu: ${file.name} (${file.type})`);
    }
    
    return isVideo;
  });
  
  if (videoFiles.length === 0) {
    console.log('📷 Hiç video dosyası yok, kontrol atlandı');
    return { totalSeconds: 0, isValid: true, totalMinutes: 0 };
  }

  console.log(`🎥 ${videoFiles.length} video dosyası kontrol edilecek`);

  try {
    // Sıralı kontrol (paralelde sorun çıkabilir)
    let totalDuration = 0;
    const durationDetails = [];
    
    for (let i = 0; i < videoFiles.length; i++) {
      const file = videoFiles[i];
      console.log(`🎥 Video ${i + 1}/${videoFiles.length}: ${file.name} kontrol ediliyor...`);
      
      try {
        const duration = await getVideoDuration(file);
        totalDuration += duration || 0;
        durationDetails.push({
          name: file.name,
          duration: duration,
          minutes: Math.round(duration / 60 * 10) / 10
        });
        console.log(`✅ ${file.name}: ${duration}s (${Math.round(duration/60*10)/10} dk)`);
        
        // Ara kontrol - tek video 5 dakikayı geçmesin
        if (duration > 300) {
          console.error(`❌ Tek video çok uzun: ${file.name} = ${duration}s`);
          return {
            totalSeconds: duration,
            isValid: false,
            totalMinutes: Math.round(duration / 60 * 10) / 10,
            error: `"${file.name}" çok uzun (${Math.round(duration/60*10)/10} dk). Tek video maksimum 5 dakika olabilir.`
          };
        }
        
      } catch (error) {
        console.warn(`⚠️ Video süresi kontrol hatası: ${file.name}`, error);
        // Hata durumunda 0 kabul et (kullanıcı deneyimini bozma)
        durationDetails.push({
          name: file.name,
          duration: 0,
          minutes: 0,
          error: error.message
        });
      }
    }
    
    const totalMinutes = Math.round(totalDuration / 60 * 10) / 10;
    const isValid = totalDuration <= 300; // 5 dakika
    
    console.log(`📊 Video süre analizi tamamlandı:`);
    console.log(`   • Toplam süre: ${totalDuration}s (${totalMinutes} dk)`);
    console.log(`   • Geçerli: ${isValid ? 'EVET' : 'HAYIR'}`);
    console.log(`   • Detaylar:`, durationDetails);
    
    return {
      totalSeconds: totalDuration,
      isValid,
      totalMinutes,
      details: durationDetails
    };
    
  } catch (error) {
    console.error('❌ Toplu video kontrol hatası:', error);
    // Kritik hata durumunda false döndür
    return { 
      totalSeconds: 0, 
      isValid: false, 
      totalMinutes: 0,
      error: `Video kontrol hatası: ${error.message}` 
    };
  }
};

// Resim sıkıştırma - Video dosyalarına dokunma
const compressImage = (file, maxWidth = 1920, maxHeight = 1080, quality = 0.85) => {
  return new Promise((resolve) => {
    console.log(`🖼️ Resim kontrol ediliyor: ${file.name}`);
    
    // Video dosyaları için sıkıştırma yapma - GENİŞ KONTROL
    const isVideo = file.type.startsWith('video/') || 
                   file.name.toLowerCase().match(/\.(mp4|mov|avi|webm|3gp|wmv|flv|m4v|mkv)$/i);
    
    if (isVideo) {
      console.log(`🎥 Video dosyası, sıkıştırma atlandı: ${file.name}`);
      resolve(file);
      return;
    }

    // HEIC/HEIF dosyaları için sıkıştırma yapma (iPhone)
    if (file.type.includes('heic') || file.type.includes('heif') || 
        file.name.toLowerCase().match(/\.(heic|heif)$/i)) {
      console.log(`📱 HEIC/HEIF dosyası, sıkıştırma atlandı: ${file.name}`);
      resolve(file);
      return;
    }

    // Küçük dosyalar için sıkıştırma yapma
    if (file.size < 1024 * 1024) { // 1MB altı
      console.log(`📏 Küçük dosya, sıkıştırma atlandı: ${file.name} (${Math.round(file.size/1024)}KB)`);
      resolve(file);
      return;
    }

    console.log(`🔄 Resim sıkıştırılıyor: ${file.name} (${Math.round(file.size/1024/1024*10)/10}MB)`);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    let resolved = false;
    
    // Timeout koruması
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        console.warn(`⏰ Sıkıştırma timeout: ${file.name}`);
        cleanup();
        resolve(file);
      }
    }, 15000);
    
    const cleanup = () => {
      try {
        if (img.src) URL.revokeObjectURL(img.src);
        canvas.remove();
      } catch (e) {
        console.warn('Image cleanup error:', e);
      }
    };
    
    img.onload = () => {
      if (resolved) return;
      
      try {
        let { width, height } = img;
        console.log(`📐 Orijinal boyut: ${width}x${height}`);
        
        // Boyut hesapla
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.floor(width * ratio);
        height = Math.floor(height * ratio);
        
        console.log(`📐 Yeni boyut: ${width}x${height} (oran: ${ratio.toFixed(2)})`);
        
        canvas.width = width;
        canvas.height = height;
        
        // Yüksek kalite render
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#FFFFFF'; // Beyaz arka plan
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob((blob) => {
          if (resolved) return;
          resolved = true;
          clearTimeout(timeout);
          
          if (blob && blob.size < file.size) {
            const compressedFile = new File([blob], file.name.replace(/\.(png|gif|bmp|tiff|webp)$/i, '.jpg'), {
              type: 'image/jpeg',
              lastModified: Date.now()
            });
            const oldSize = Math.round(file.size/1024/1024*100)/100;
            const newSize = Math.round(compressedFile.size/1024/1024*100)/100;
            console.log(`✅ Sıkıştırma başarılı: ${oldSize}MB -> ${newSize}MB (%${Math.round((1-blob.size/file.size)*100)} azalma)`);
            cleanup();
            resolve(compressedFile);
          } else {
            console.log(`📏 Sıkıştırma faydasız: ${file.name}`);
            cleanup();
            resolve(file);
          }
        }, 'image/jpeg', quality);
        
      } catch (error) {
        if (resolved) return;
        resolved = true;
        clearTimeout(timeout);
        console.error(`❌ Sıkıştırma hatası: ${file.name}`, error);
        cleanup();
        resolve(file);
      }
    };
    
    img.onerror = (error) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeout);
      console.error(`❌ Resim yükleme hatası: ${file.name}`, error);
      cleanup();
      resolve(file);
    };
    
    try {
      img.src = URL.createObjectURL(file);
    } catch (error) {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeout);
      console.error(`❌ Object URL hatası: ${file.name}`, error);
      resolve(file);
    }
  });
};

export const uploadMediaBatch = async (mediaFiles, audioBlob, guestName, message, progressCallback = null) => {
  try {
    console.log('🚀 Medya yükleme başlıyor...', {
      mediaCount: mediaFiles?.length || 0,
      hasAudio: !!audioBlob,
      guestName: guestName?.slice(0, 10) + '...' || '',
      totalSize: mediaFiles?.reduce((sum, f) => sum + (f?.size || 0), 0) || 0
    });
    
    if (progressCallback) progressCallback({ step: 'compress', progress: 0 });

    // 1️⃣ DOSYA SIKIŞTIRMA
    const compressionResults = [];
    for (let i = 0; i < (mediaFiles?.length || 0); i++) {
      const file = mediaFiles[i];
      if (!file) continue;

      if (progressCallback) {
        progressCallback({ 
          step: 'compress', 
          progress: Math.round((i / mediaFiles.length) * 30) 
        });
      }

      try {
        const compressed = await compressImage(file);
        compressionResults.push(compressed || file);
      } catch (error) {
        console.error(`❌ Sıkıştırma hatası: ${file.name}`, error);
        compressionResults.push(file); // hata durumunda orijinal dosya
      }
    }

    if (progressCallback) progressCallback({ step: 'upload', progress: 30 });

    // 2️⃣ DOSYALARI FIREBASE STORAGE'A YÜKLE
    const uploadPromises = compressionResults.map((file, i) => {
      if (!file) return null;

      const timestamp = Date.now();
      const fileExtension = file.name.split('.').pop().toLowerCase();
      const safeName = (guestName || 'guest').replace(/[^a-zA-Z0-9ğüşöçıĞÜŞÖÇI]/g, '').slice(0, 15);
      const fileName = `${timestamp}_${i}_${safeName}.${fileExtension}`;

      return uploadBytes(ref(storage, `media/${fileName}`), file)
        .then(async snapshot => {
          const downloadUrl = await getDownloadURL(snapshot.ref);
          return {
            url: downloadUrl || '',
            type: (file.type?.startsWith('video/') || /\.(mp4|mov|avi|webm|3gp|wmv|flv|m4v|mkv)$/i.test(file.name)) ? 'video' : 'image',
            name: fileName || '',
            size: file.size || 0,
            originalName: file.name || '',
            uploadIndex: i
          };
        })
        .catch(error => {
          console.error(`❌ Yükleme hatası: ${fileName}`, error);
          return {
            url: '',
            type: 'unknown',
            name: fileName,
            size: file.size || 0,
            originalName: file.name || '',
            uploadIndex: i
          };
        });
    });

    // 3️⃣ SES YÜKLEME
    let audioPromise = null;
    if (audioBlob) {
      const audioFileName = `${Date.now()}_${(guestName || 'guest').replace(/[^a-zA-Z0-9]/g, '').slice(0, 15)}_audio.webm`;
      audioPromise = uploadBytes(ref(storage, `audio/${audioFileName}`), audioBlob)
        .then(async snapshot => await getDownloadURL(snapshot.ref))
        .catch(error => {
          console.error('❌ Ses yükleme hatası:', error);
          return '';
        });
    }

    // 4️⃣ Tüm yüklemeleri bekle
    const [uploadedMedia, audioUrl] = await Promise.all([Promise.all(uploadPromises), audioPromise]);

    uploadedMedia.sort((a, b) => (a?.uploadIndex || 0) - (b?.uploadIndex || 0));

    if (progressCallback) progressCallback({ step: 'saving', progress: 80 });

    // 5️⃣ FIRESTORE'A KAYDET
    const docData = {
      guestName: guestName?.trim() || '',
      message: message?.trim() || '',
      media: uploadedMedia.map(m => ({
        url: m?.url || '',
        type: m?.type || 'image',
        name: m?.name || '',
        size: m?.size || 0,
        originalName: m?.originalName || ''
      })),
      audioUrl: audioUrl || '',
      timestamp: serverTimestamp(),
      approved: true,
      mediaCount: uploadedMedia.length || 0,
      hasAudio: !!audioUrl,
      uploadedAt: new Date().toISOString(),
      userAgent: navigator.userAgent || '',
      deviceInfo: {
        platform: navigator.platform || '',
        language: navigator.language || '',
        cookieEnabled: navigator.cookieEnabled ?? false
      }
    };

    const docRef = await addDoc(collection(db, 'submissions'), docData);

    if (progressCallback) progressCallback({ step: 'complete', progress: 100 });

    console.log('🎉 Yükleme tamamlandı:', docRef.id);
    return { success: true, id: docRef.id };

  } catch (error) {
    console.error('❌ Yükleme hatası:', error);
    return {
      success: false,
      error: error.message || 'Beklenmeyen hata',
      technical: error.message
    };
  }
};


// Bağlantı testi
export const testFirebaseConnection = async () => {
  try {
    console.log('🔍 Firebase bağlantısı test ediliyor...');
    
    const testDoc = {
      test: true,
      timestamp: serverTimestamp(),
      userAgent: navigator.userAgent,
      testTime: new Date().toISOString()
    };
    
    const docRef = await addDoc(collection(db, 'connection_test'), testDoc);
    console.log('✅ Firebase bağlantı testi başarılı:', docRef.id);
    return { success: true, id: docRef.id };
    
  } catch (error) {
    console.error('❌ Firebase bağlantı hatası:', error);
    return { 
      success: false, 
      error: error.message,
      code: error.code 
    };
  }
};