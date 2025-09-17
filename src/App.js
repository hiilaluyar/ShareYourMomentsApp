// src/App.js - Video Sorunları Tamamen Düzeltilmiş Versiyon
import React, { useState, useCallback } from 'react';
import { uploadMediaBatch, validateMediaFile, checkTotalVideoDuration } from './firebaseFunctions';
import './App.css';

function App() {
  const [mediaFiles, setMediaFiles] = useState([]);
  const [audioBlob, setAudioBlob] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [recordingInterval, setRecordingInterval] = useState(null);
  const [formData, setFormData] = useState({
    guestName: '',
    message: ''
  });
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ step: '', progress: 0 });
  const [debugInfo, setDebugInfo] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false); // Dosya işleme durumu

  // Debug log fonksiyonu
  const addDebugLog = (message) => {
    console.log(message);
    setDebugInfo(prev => [...prev, `${new Date().toLocaleTimeString()}: ${message}`].slice(-10));
  };

  // Medya dosyası seçme - TAMAMEN YENİDEN YAZILDI
  const handleMediaSelect = useCallback(async (event) => {
    const files = Array.from(event.target.files);
    addDebugLog(`📁 ${files.length} dosya seçildi`);
    
    if (files.length === 0) {
      addDebugLog('❌ Hiç dosya seçilmedi');
      return;
    }
    
    if (mediaFiles.length + files.length > 15) {
      alert('⚠️ En fazla 15 dosya yükleyebilirsiniz!');
      addDebugLog('❌ Maksimum dosya sayısı aşıldı');
      return;
    }

    setIsProcessing(true);
    addDebugLog('⏳ Dosyalar işleniyor...');

    try {
      // Her dosyayı tek tek işle - DETAYLI KONTROL
      const processedFiles = [];
      const errorMessages = [];
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        addDebugLog(`🔍 ${i + 1}/${files.length}: ${file.name} kontrol ediliyor...`);
        addDebugLog(`📊 Dosya bilgileri: ${file.type} | ${Math.round(file.size/1024/1024*100)/100}MB`);
        
        try {
          // 1. Temel dosya kontrolü
          if (!file || file.size === 0) {
            errorMessages.push(`❌ ${file?.name || 'Bilinmeyen dosya'}: Dosya boş veya bozuk`);
            addDebugLog(`❌ ${file?.name}: Boş dosya`);
            continue;
          }

          // 2. Dosya validasyonu
          const validation = validateMediaFile(file);
          if (!validation.valid) {
            errorMessages.push(`❌ ${file.name}: ${validation.error}`);
            addDebugLog(`❌ ${file.name}: ${validation.error}`);
            continue;
          }

          const fileToUse = validation.correctedFile || file;
          addDebugLog(`✅ ${file.name}: Dosya geçerli`);

          // 3. Video ise süre kontrolü yap (TEK TEK)
          if (fileToUse.type.startsWith('video/') || 
              fileToUse.name.toLowerCase().match(/\.(mp4|mov|avi|webm|3gp)$/i)) {
            
            addDebugLog(`🎥 ${file.name}: Video süresi kontrol ediliyor...`);
            
            try {
              // Mevcut videolarla beraber süre kontrolü
              const allVideos = [
                ...mediaFiles.filter(m => m.type === 'video').map(m => m.file),
                ...processedFiles.filter(f => f.type === 'video').map(f => f.file),
                fileToUse
              ];
              
              const durationCheck = await checkTotalVideoDuration(allVideos);
              
              if (!durationCheck.isValid) {
                errorMessages.push(`⏰ ${file.name}: Video süresi limiti aşıldı (Toplam: ${durationCheck.totalMinutes} dk > 5 dk)`);
                addDebugLog(`⏰ ${file.name}: Video süresi aşıldı`);
                continue;
              }
              
              addDebugLog(`✅ ${file.name}: Video süresi uygun (${durationCheck.totalMinutes} dk)`);
            } catch (durationError) {
              console.warn('Video süre kontrolü hatası:', durationError);
              addDebugLog(`⚠️ ${file.name}: Video süresi kontrol edilemedi, devam ediliyor`);
              // Süre kontrolü hatasında devam et
            }
          }

          // 4. Dosyayı işlenmiş listesine ekle
          const processedFile = {
            file: fileToUse,
            id: Date.now() + Math.random() + i,
            preview: URL.createObjectURL(fileToUse),
            type: (fileToUse.type.startsWith('video/') || 
                   fileToUse.name.toLowerCase().match(/\.(mp4|mov|avi|webm|3gp)$/i)) ? 'video' : 'image',
            name: fileToUse.name,
            size: fileToUse.size,
            originalName: file.name
          };

          processedFiles.push(processedFile);
          addDebugLog(`✅ ${file.name}: Başarıyla işlendi`);

        } catch (fileError) {
          console.error(`Dosya işleme hatası: ${file.name}`, fileError);
          errorMessages.push(`❌ ${file.name}: İşleme hatası - ${fileError.message}`);
          addDebugLog(`❌ ${file.name}: İşleme hatası - ${fileError.message}`);
        }
      }

      // 5. Sonuçları göster
      if (errorMessages.length > 0) {
        const errorText = errorMessages.join('\n');
        alert(`⚠️ Bazı dosyalar eklenemedi:\n\n${errorText}\n\n${processedFiles.length} dosya başarıyla eklendi.`);
        addDebugLog(`⚠️ ${errorMessages.length} dosyada hata, ${processedFiles.length} dosya başarılı`);
      }

      if (processedFiles.length > 0) {
        setMediaFiles(prev => [...prev, ...processedFiles]);
        addDebugLog(`🎉 ${processedFiles.length} dosya başarıyla eklendi`);
      } else {
        addDebugLog('❌ Hiç dosya eklenemedi');
        if (errorMessages.length === 0) {
          alert('❌ Hiçbir dosya eklenemedi. Lütfen desteklenen formatları kullanın (JPG, PNG, MP4, MOV)');
        }
      }

    } catch (generalError) {
      console.error('Genel dosya işleme hatası:', generalError);
      addDebugLog(`❌ Genel hata: ${generalError.message}`);
      alert(`❌ Dosya işleme hatası:\n\n${generalError.message}\n\nLütfen tekrar deneyin veya farklı dosyalar seçin.`);
    }

    setIsProcessing(false);
    // Input'u temizle
    event.target.value = '';
    addDebugLog('✅ Dosya işleme tamamlandı');
  }, [mediaFiles]);

  // Dosya silme
  const removeFile = useCallback((id) => {
    setMediaFiles(prev => {
      const file = prev.find(f => f.id === id);
      if (file) {
        URL.revokeObjectURL(file.preview);
        addDebugLog(`🗑️ Dosya silindi: ${file.name}`);
      }
      return prev.filter(f => f.id !== id);
    });
  }, []);

  // Ses kaydı fonksiyonları
  const startRecording = async () => {
    try {
      addDebugLog('🎙️ Ses kaydı başlatılıyor...');
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 22050
        }
      });
      
      const mimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg'
      ];
      
      let mimeType = mimeTypes.find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) mimeType = '';
      
      const recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 32000
      });
      
      const chunks = [];

      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType || 'audio/webm' });
        setAudioBlob(blob);
        addDebugLog(`🎵 Ses kaydı tamamlandı: ${blob.size} bytes`);
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
      setRecordingTime(0);

      const interval = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
      setRecordingInterval(interval);

      addDebugLog('✅ Ses kaydı başladı');

    } catch (error) {
      console.error('Ses kaydı hatası:', error);
      addDebugLog(`❌ Ses kaydı hatası: ${error.message}`);
      alert('🎤 Mikrofon erişimi gerekli!\n\nTarayıcınızın mikrofon iznini kontrol edin.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
      setIsRecording(false);
      setMediaRecorder(null);
      if (recordingInterval) {
        clearInterval(recordingInterval);
        setRecordingInterval(null);
      }
      addDebugLog('⏹️ Ses kaydı durduruldu');
    }
  };

  const removeAudio = () => {
    setAudioBlob(null);
    setRecordingTime(0);
    addDebugLog('🗑️ Ses kaydı silindi');
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Progress callback fonksiyonu
  const handleUploadProgress = (progressData) => {
    setUploadProgress(progressData);
    addDebugLog(`📤 ${progressData.step} - %${progressData.progress}`);
  };

  // Yükleme işlemi
  const handleUpload = async () => {
    if (!formData.guestName.trim() || !formData.message.trim()) {
      alert('📝 Lütfen adınızı ve mesajınızı yazın!');
      return;
    }

    if (mediaFiles.length === 0 && !audioBlob) {
      alert('📷 En az bir medya dosyası veya ses kaydı ekleyin!');
      return;
    }

    addDebugLog(`📤 Yükleme başlıyor: ${mediaFiles.length} dosya, ${audioBlob ? 'ses var' : 'ses yok'}`);
    
    setIsUploading(true);
    setUploadProgress({ step: 'başlıyor', progress: 0 });

    try {
      const result = await uploadMediaBatch(
        mediaFiles.map(f => f.file),
        audioBlob,
        formData.guestName,
        formData.message,
        handleUploadProgress
      );

      if (result.success) {
        setUploadProgress({ step: 'tamamlandı', progress: 100 });
        addDebugLog('🎉 Yükleme başarılı!');
        
        alert('🎉 Medyalarınız başarıyla yüklendi! Teşekkürler 💕');
        
        // Form temizleme
        mediaFiles.forEach(file => URL.revokeObjectURL(file.preview));
        setMediaFiles([]);
        setAudioBlob(null);
        setFormData({ guestName: '', message: '' });
        setRecordingTime(0);
        setUploadProgress({ step: '', progress: 0 });
        setDebugInfo([]);
        
      } else {
        addDebugLog(`❌ Yükleme hatası: ${result.error}`);
        alert(`❌ Yükleme hatası:\n\n${result.error}\n\nLütfen tekrar deneyin.`);
      }
    } catch (error) {
      console.error('Yükleme hatası:', error);
      addDebugLog(`❌ Beklenmeyen hata: ${error.message}`);
      alert(`Beklenmeyen bir hata oluştu:\n\n${error.message}\n\nLütfen sayfayı yenileyip tekrar deneyin.`);
    }

    setIsUploading(false);
  };

  // Progress mesajları
  const getProgressMessage = (step, progress) => {
    switch (step) {
      case 'compress':
        return `📸 Dosyalar optimize ediliyor... ${progress}%`;
      case 'upload':
        return `☁️ Dosyalar yükleniyor... ${progress}%`;
      case 'saving':
        return `💾 Kaydediliyor... ${progress}%`;
      case 'complete':
        return `✅ Tamamlandı! ${progress}%`;
      default:
        return '⏳ Hazırlanıyor...';
    }
  };

  return (
    <div className="app-container">
      <div className="upload-card">
        {/* Başlık */}
        <div className="card-header">
          <h1 className="card-title">Her & Him </h1>
          <p className="card-subtitle">Save The Date</p>
        </div>

        {/* Medya Yükleme */}
        <div className="form-group">
          <label className="form-label">
            📸 Fotoğraf
          </label>
          <div className="media-upload-area">
            <input
              type="file"
              multiple
              accept="image/*,video/*,.mov,.avi,.mp4,.webm,.3gp,.MOV,.MP4,.AVI,.WEBM,.3GP"
              onChange={handleMediaSelect}
              className="file-input"
              id="media-input"
              disabled={isUploading || isProcessing}
            />
            <label htmlFor="media-input" className={`upload-label ${isProcessing ? 'processing' : ''}`}>
              <div className="upload-content">
                <span className="upload-icon">
                  {isProcessing ? '⏳' : '📤'}
                </span>
                <p>{isProcessing ? 'Dosyalar İşleniyor...' : 'Fotoğraf Ekle (Tek Seferde 15 Adet)'}</p>
                <small>
                 {isProcessing && 'Lütfen bekleyin...'}
                </small>
              </div>
            </label>
          </div>
        </div>

        {/* Medya Önizleme */}
        {mediaFiles.length > 0 && (
          <div className="media-preview">
            <div className="preview-header">
              <span>📁 {mediaFiles.length} dosya seçildi</span>
              <small>
                {mediaFiles.filter(f => f.type === 'video').length > 0 && 
                  `🎥 ${mediaFiles.filter(f => f.type === 'video').length} video`}
              </small>
            </div>
            {mediaFiles.map((media) => (
              <div key={media.id} className="media-item">
                {media.type === 'video' ? (
                  <video 
                    src={media.preview} 
                    className="media-thumbnail"
                    controls={false}
                    muted
                    onError={(e) => {
                      console.error('Video preview error:', media.name);
                      addDebugLog(`❌ Video preview hatası: ${media.name}`);
                    }}
                  />
                ) : (
                  <img 
                    src={media.preview} 
                    alt="Preview" 
                    className="media-thumbnail"
                    onError={(e) => {
                      console.error('Image preview error:', media.name);
                      addDebugLog(`❌ Resim preview hatası: ${media.name}`);
                    }}
                  />
                )}
                <button
                  onClick={() => removeFile(media.id)}
                  className="remove-media"
                  disabled={isUploading || isProcessing}
                  title="Dosyayı kaldır"
                >
                  ×
                </button>
                <div className="media-type" title={`${media.name} (${Math.round(media.size/1024)}KB)`}>
                  {media.type === 'video' ? '🎥' : '📷'}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Ses Kaydı */}
        <div className="form-group">
          <label className="form-label">🎙️ Sesli Not</label>
          {!audioBlob ? (
            <div className="audio-record">
              {!isRecording ? (
                <button
                  onClick={startRecording}
                  className="record-button start"
                  disabled={isUploading || isProcessing}
                >
                  🎙️ Ses Kaydı Başlat
                </button>
              ) : (
                <div className="recording-controls">
                  <div className="recording-info">
                    <div className="recording-indicator">🔴 Kayıt alınıyor...</div>
                    <div className="recording-time">{formatTime(recordingTime)}</div>
                  </div>
                  <button
                    onClick={stopRecording}
                    className="record-button stop"
                  >
                    ⏹️ Durdur
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="audio-preview">
              <div className="audio-info">
                <span>🎵 Ses kaydı hazır ({formatTime(recordingTime)})</span>
                <button 
                  onClick={removeAudio} 
                  className="remove-audio"
                  disabled={isUploading || isProcessing}
                >
                  🗑️ Sil
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Ad */}
        <div className="form-group">
          <label className="form-label">👤 Adınız</label>
          <input
            type="text"
            value={formData.guestName}
            onChange={(e) => setFormData({ ...formData, guestName: e.target.value })}
            placeholder="Adınızı yazın..."
            className="form-input"
            disabled={isUploading || isProcessing}
          />
        </div>

        {/* Mesaj */}
        <div className="form-group">
          <label className="form-label">💌 Mesajınız</label>
          <textarea
            value={formData.message}
            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
            placeholder="Mesajınızı yazın..."
            rows={3}
            className="form-textarea"
            disabled={isUploading || isProcessing}
          />
        </div>

        {/* Progress Bar */}
        {(isUploading || isProcessing) && (
          <div className="upload-progress">
            <div className="progress-bar">
              <div 
                className="progress-fill" 
                style={{ width: `${isProcessing ? 50 : uploadProgress.progress}%` }}
              ></div>
            </div>
            <p className="progress-text">
              {isProcessing 
                ? '⏳ Dosyalar kontrol ediliyor ve hazırlanıyor...' 
                : getProgressMessage(uploadProgress.step, uploadProgress.progress)
              }
            </p>
          </div>
        )}

        {/* Gönder Butonu */}
        <button
          onClick={handleUpload}
          disabled={isUploading || isProcessing || (mediaFiles.length === 0 && !audioBlob)}
          className={`submit-button ${(isUploading || isProcessing) ? 'loading' : ''}`}
        >
          {isProcessing ? '⏳ Hazırlanıyor...' :
           isUploading ? '📤 Yükleniyor...' : '💕 Gönder'}
        </button>

      </div>
    </div>
  );
}

export default App;