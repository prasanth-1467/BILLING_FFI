import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected UI error occurred.'
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Uncaught UI error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0F19] text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#111726] border border-[#1F2B45] rounded-2xl p-6 space-y-4 shadow-2xl text-center">
            <h2 className="text-lg font-bold text-[#FF7A18]">Something went wrong</h2>
            <p className="text-xs text-[#94A3B8] break-words">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-primary px-5 py-2 text-xs font-bold rounded-xl cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
