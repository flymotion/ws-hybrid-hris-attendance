flowchart TD
    A[Start] --> B[Sign Up\nSign In]
    B --> R[Send OTP via WhatsApp]
    R --> S[Enter OTP]
    S --> T{OTP Verified}
    T -->|Yes| C{Role Employee\nAdmin}
    T -->|No| U[OTP Failed]
    U --> S
    C -->|Employee| D[Employee\nDashboard]
    C -->|Admin| E[Admin\nDashboard]
    D --> F[Clock In\nOut]
    F --> G{Within Office\nRadius}
    G -->|Yes| H[Capture GPS\nSelfie]
    G -->|No| I[Show Outside\nRadius Error]
    H --> J[Save Attendance\nLog]
    J --> D
    D --> K[Attendance\nHistory]
    D --> L[Leave\nRequest]
    D --> M[Cash Advance\nRequest]
    K --> D
    L --> E
    M --> E
    E --> N[Employee\nManagement]
    E --> O[Approve\nRequests]
    E --> P[Payroll\nProcessing]
    E --> Q[Report\nGeneration]
    N --> E
    O --> E
    P --> E
    Q --> E