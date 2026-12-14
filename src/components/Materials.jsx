import { useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  Search,
  Filter,
  BookOpen,
  Trash2,
  Link as LinkIcon,
  File,
  Upload,
  X,
  Download,
  Eye,
  Image as ImageIcon,
  Presentation,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { COLORS } from '@/theme/themeConstants';
import { materialService, courseService } from '@/services/apiService';

const ALLOWED_EXTENSIONS = ['.pdf', '.ppt', '.pptx', '.jpg', '.jpeg'];
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileIcon(fileType) {
  switch ((fileType || '').toLowerCase()) {
    case 'pdf':
      return FileText;
    case 'ppt':
    case 'pptx':
      return Presentation;
    case 'jpg':
    case 'jpeg':
      return ImageIcon;
    case 'link':
      return LinkIcon;
    default:
      return File;
  }
}

export default function Materials() {
  const [materials, setMaterials] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null); // { type: 'error' | 'success', text: string }

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadCourseId, setUploadCourseId] = useState('');
  const [fileName, setFileName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    if (selectedCourse !== 'all') {
      fetchMaterials(selectedCourse);
    } else if (courses.length > 0) {
      fetchAllCourseMaterials(courses);
    } else {
      setMaterials([]);
      setLoading(false);
    }
  }, [selectedCourse, courses]);

  const fetchAllCourseMaterials = async (courseList) => {
    try {
      setLoading(true);
      const all = await Promise.all(
        courseList.map(async (c) => {
          try {
            const res = await materialService.getMaterialsByCourse(c.id || c.ID);
            return Array.isArray(res) ? res : [];
          } catch {
            return [];
          }
        })
      );
      setMaterials(all.flat());
    } catch {
      setMaterials([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchCourses = async () => {
    try {
      const res = await courseService.getTeacherCourses();
      const list = Array.isArray(res) ? res : [];
      setCourses(list);
      if (list.length > 0) {
        setSelectedCourse(String(list[0].id || list[0].ID));
      } else {
        setLoading(false);
      }
    } catch {
      setBanner({ type: 'error', text: 'Failed to load courses.' });
      setLoading(false);
    }
  };

  const fetchMaterials = async (courseId) => {
    try {
      setLoading(true);
      const res = await materialService.getMaterialsByCourse(courseId);
      setMaterials(Array.isArray(res) ? res : []);
    } catch {
      setBanner({ type: 'error', text: 'Failed to fetch materials.' });
    } finally {
      setLoading(false);
    }
  };

  const openUploadModal = () => {
    setUploadError('');
    setFileName('');
    setDescription('');
    setSelectedFile(null);
    setUploadProgress(0);
    const defaultCourse =
      selectedCourse !== 'all'
        ? selectedCourse
        : courses.length > 0
          ? String(courses[0].id || courses[0].ID)
          : '';
    setUploadCourseId(defaultCourse);
    setShowUploadModal(true);
  };

  const handleFileChange = (e) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!hasAllowedExt) {
      setUploadError('Unsupported file type. Please select a PDF, PPT, PPTX, or JPG file.');
      setSelectedFile(null);
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError('File size exceeds the 20 MB limit.');
      setSelectedFile(null);
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
    if (!fileName.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      setFileName(baseName);
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setUploadError('');

    if (!uploadCourseId) {
      setUploadError('Please select a course.');
      return;
    }
    if (!fileName.trim()) {
      setUploadError('Please enter a file name.');
      return;
    }
    if (!selectedFile) {
      setUploadError('Please choose a PDF, PPT, PPTX, or JPG file to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('course_id', uploadCourseId);
    formData.append('title', fileName.trim());
    formData.append('description', description.trim());
    formData.append('file', selectedFile);

    try {
      setUploading(true);
      setUploadProgress(0);
      const res = await materialService.createMaterial(formData, (progressEvent) => {
        if (progressEvent.total) {
          const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(pct);
        }
      });
      const created = res.material || res;
      if (selectedCourse === 'all' || String(selectedCourse) === String(uploadCourseId)) {
        setMaterials((prev) => [created, ...prev]);
      } else {
        setSelectedCourse(String(uploadCourseId));
      }
      setShowUploadModal(false);
      setBanner({ type: 'success', text: 'Material uploaded successfully.' });
    } catch (error) {
      setUploadError(error?.error || error?.message || 'Failed to upload material.');
    } finally {
      setUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id || deleteTarget.ID;
    try {
      setDeleting(true);
      await materialService.deleteMaterial(id);
      setMaterials((prev) => prev.filter((m) => (m.id || m.ID) !== id));
      setDeleteTarget(null);
      setBanner({ type: 'success', text: 'Material deleted successfully.' });
    } catch (error) {
      setBanner({ type: 'error', text: error?.error || 'Failed to delete material.' });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleDownload = async (material, preview = false) => {
    const id = material.id || material.ID;
    const fileType = (material.file_type || '').toLowerCase();
    if (fileType === 'link' && material.file_url) {
      window.open(material.file_url, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      const downloadName = material.original_name || `${material.title || 'material'}.${fileType || 'pdf'}`;
      await materialService.downloadMaterial(id, downloadName, preview);
    } catch (error) {
      setBanner({ type: 'error', text: error?.error || 'Failed to access material file.' });
    }
  };

  const filteredMaterials = materials.filter((m) =>
    (m.title || m.Title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (m.description || m.Description || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-8">
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold mb-2" style={{ color: COLORS.primary }}>
            Learning Materials
          </h1>
          <p className="text-gray-600">Upload and manage course materials (PDF, PPT, JPG)</p>
        </div>
        <button
          onClick={openUploadModal}
          disabled={courses.length === 0}
          className="flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors hover:shadow-lg disabled:opacity-50"
          style={{ backgroundColor: COLORS.secondary, color: COLORS.background }}
        >
          <Plus size={20} />
          Upload Material
        </button>
      </div>

      {banner && (
        <div
          className={`mb-6 flex items-center justify-between px-4 py-3 rounded-lg border ${
            banner.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-green-50 border-green-200 text-green-700'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            {banner.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            <span>{banner.text}</span>
          </div>
          <button onClick={() => setBanner(null)} className="text-current opacity-70 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search size={20} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search materials..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent"
          />
        </div>

        <div className="relative">
          <Filter size={20} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="pl-10 pr-8 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary appearance-none bg-white min-w-[200px]"
          >
            <option value="all">All Courses</option>
            {courses.map((course) => (
              <option key={course.id || course.ID} value={String(course.id || course.ID)}>
                {course.name || course.title || course.Name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Loading materials...</div>
      ) : filteredMaterials.length === 0 ? (
        <div className="bg-white rounded-xl p-12 shadow-sm border border-gray-100 text-center">
          <BookOpen size={48} className="mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-600 mb-2">No materials found</h3>
          <p className="text-gray-500">Select a course and upload PDF, PPT, or JPG materials to see them here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMaterials.map((material) => {
            const Icon = getFileIcon(material.file_type);
            const fileType = (material.file_type || 'file').toLowerCase();
            const canPreview = fileType === 'pdf' || fileType === 'jpg' || fileType === 'jpeg';

            return (
              <div
                key={material.id || material.ID}
                className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-12 h-12 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${COLORS.secondary}15` }}
                      >
                        <Icon size={24} style={{ color: COLORS.secondary }} />
                      </div>
                      <div>
                        <span className="inline-block text-xs font-semibold uppercase px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                          {fileType}
                        </span>
                        {material.file_size > 0 && (
                          <span className="ml-2 text-xs text-gray-400">{formatFileSize(material.file_size)}</span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => setDeleteTarget(material)}
                      className="text-gray-400 hover:text-red-500 p-1"
                      title="Delete material"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>

                  <h3 className="font-semibold text-lg mb-1 text-gray-900">{material.title || material.Title}</h3>
                  <p className="text-sm text-gray-500 mb-3 line-clamp-2">
                    {material.description || material.Description || 'No description provided'}
                  </p>
                  {material.original_name && (
                    <p className="text-xs text-gray-400 mb-4 truncate" title={material.original_name}>
                      File: {material.original_name}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 pt-3 border-t border-gray-100">
                  {canPreview && (
                    <button
                      onClick={() => handleDownload(material, true)}
                      className="text-sm font-medium hover:underline flex items-center gap-1"
                      style={{ color: COLORS.primary }}
                    >
                      <Eye size={14} />
                      Preview
                    </button>
                  )}
                  <button
                    onClick={() => handleDownload(material, false)}
                    className="text-sm font-medium hover:underline flex items-center gap-1"
                    style={{ color: COLORS.secondary }}
                  >
                    <Download size={14} />
                    Download
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Material Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-xl font-bold" style={{ color: COLORS.primary }}>
                Upload Course Material
              </h2>
              <button
                onClick={() => !uploading && setShowUploadModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-6 space-y-4">
              {uploadError && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Course</label>
                <select
                  value={uploadCourseId}
                  onChange={(e) => setUploadCourseId(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary bg-white"
                  required
                >
                  <option value="">Select a course</option>
                  {courses.map((course) => (
                    <option key={course.id || course.ID} value={String(course.id || course.ID)}>
                      {course.name || course.title || course.Name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">File Name</label>
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  disabled={uploading}
                  maxLength={200}
                  placeholder="e.g., Week 1 Lecture Slides"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={uploading}
                  maxLength={2000}
                  rows={3}
                  placeholder="Describe what this material covers..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  File (PDF, PPT, PPTX, or JPG — max 20 MB)
                </label>
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-gray-400 bg-gray-50 transition-colors px-4 text-center">
                  <Upload size={24} className="text-gray-400 mb-2" />
                  {selectedFile ? (
                    <div className="text-sm">
                      <p className="font-medium text-gray-800 truncate max-w-xs">{selectedFile.name}</p>
                      <p className="text-xs text-gray-500">{formatFileSize(selectedFile.size)}</p>
                    </div>
                  ) : (
                    <div className="text-sm text-gray-500">
                      <span className="font-medium text-gray-700">Click to choose a file</span>
                      <p className="text-xs text-gray-400 mt-1">Allowed: .pdf, .ppt, .pptx, .jpg, .jpeg</p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.ppt,.pptx,.jpg,.jpeg,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/jpeg"
                    onChange={handleFileChange}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>

              {uploading && (
                <div>
                  <div className="flex justify-between text-xs text-gray-600 mb-1">
                    <span>Uploading...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="h-2 rounded-full transition-all duration-200"
                      style={{ width: `${uploadProgress}%`, backgroundColor: COLORS.secondary }}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  disabled={uploading}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-5 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
                  style={{ backgroundColor: COLORS.secondary, color: COLORS.background }}
                >
                  {uploading ? 'Uploading...' : 'Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Material</h3>
            <p className="text-sm text-gray-600 mb-6">
              Are you sure you want to delete <span className="font-semibold">{deleteTarget.title || deleteTarget.Title}</span>? This will also remove the uploaded file from the server.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
