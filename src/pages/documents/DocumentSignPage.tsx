import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getDocumentById, signDocument } from '../../services/documentService';
import SignatureCanvas from 'react-signature-canvas';
import toast from 'react-hot-toast';

const DocumentSignPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const signatureRef = useRef<SignatureCanvas>(null);
  const [loading, setLoading] = useState(false);
  const [document, setDocument] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (id) {
      fetchDocument(id);
    }
  }, [id]);

  const fetchDocument = async (docId: string) => {
    try {
      const data = await getDocumentById(docId);
      setDocument(data);
    } catch (error) {
      toast.error('Failed to load document');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSign = async () => {
    if (!signatureRef.current) return;

    const signatureData = signatureRef.current.toDataURL();
    if (signatureData === 'data:,') {
      toast.error('Please draw your signature first');
      return;
    }

    setLoading(true);
    try {
      await signDocument(id!, signatureData);
      toast.success('Document signed successfully!');
      navigate('/documents');
    } catch (error) {
      toast.error('Failed to sign document');
    } finally {
      setLoading(false);
    }
  };

  const clearSignature = () => {
    if (signatureRef.current) {
      signatureRef.current.clear();
    }
  };

  if (isLoading) {
    return <div className="text-center py-12 text-gray-500">Loading document...</div>;
  }

  if (!document) {
    return <div className="text-center py-12 text-gray-500">Document not found</div>;
  }

  return (
    <div className="max-w-3xl mx-auto p-6">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">✍️ Sign Document</h1>
      
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <h2 className="text-lg font-semibold">{document.title}</h2>
        <p className="text-gray-600 text-sm">{document.description}</p>
        <div className="mt-2 flex gap-4 text-sm text-gray-500">
          <span>File: {document.fileName}</span>
          <span>Status: <span className="capitalize">{document.status}</span></span>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <label className="block text-gray-700 text-sm font-bold mb-2">
          Draw Your Signature
        </label>
        <div className="border-2 border-gray-300 rounded-lg">
          <SignatureCanvas
            ref={signatureRef}
            canvasProps={{
              className: 'w-full h-48 rounded-lg',
              style: { background: 'white' },
            }}
            penColor="#1a56db"
            backgroundColor="white"
          />
        </div>

        <div className="flex gap-4 mt-4">
          <button
            onClick={clearSignature}
            className="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition-colors"
          >
            Clear
          </button>
          <button
            onClick={handleSign}
            disabled={loading}
            className={`flex-1 py-2 px-4 rounded-lg transition-colors ${
              loading
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-green-500 hover:bg-green-600 text-white'
            }`}
          >
            {loading ? 'Signing...' : '✍️ Sign Document'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocumentSignPage;