# Entity-Relationship (ER) Diagram — Smart School Management System

Below is the complete database model structure formatted as a Mermaid ER Diagram representing all core entities, attributes, primary/foreign keys, and relational cardinalities.

```mermaid
erDiagram
    User ||--o| Student : "has profile"
    User ||--o| Staff : "has profile"
    User ||--o{ ParentChild : "parent to"
    Student ||--o{ ParentChild : "child of"
    
    Class ||--o{ Student : "enrolls"
    Class ||--o| Staff : "managed by"
    Class ||--o{ Timetable : "scheduled in"
    Class ||--o{ Exam : "assessed in"
    Class ||--o{ FeeStructure : "defines"
    
    Staff ||--o{ Timetable : "teaches"
    Staff ||--o{ Exam : "creates"
    
    Student ||--o{ Grade : "receives"
    Exam ||--o{ Grade : "evaluates"
    
    Student ||--o{ Attendance : "marked in"
    
    Student ||--o{ Invoice : "billed"
    FeeStructure ||--o{ Invoice : "applies to"
    Invoice ||--o{ Payment : "settled by"
    
    Student ||--o{ Scholarship : "awarded"

    User {
        String id PK
        String email UK
        String name
        String password
        Enum role
        String image
        DateTime createdAt
        DateTime updatedAt
    }

    Student {
        String id PK
        String userId FK,UK
        DateTime dateOfBirth
        Enum gender
        String address
        String emergencyContact
        String guardianName
        String guardianPhone
        String classId FK
        Boolean isActive
    }

    Staff {
        String id PK
        String userId FK,UK
        String staffId UK
        String department
        String designation
        DateTime dateOfJoining
        String qualifications
        String specialization
        String classManagedId FK,UK
    }

    Class {
        String id PK
        String name
        String academicYear
        String roomNumber
        Int capacity
        String classTeacherId FK,UK
    }

    Timetable {
        String id PK
        String classId FK
        Enum dayOfWeek
        String startTime
        String endTime
        String subjectName
        String teacherId FK
    }

    Exam {
        String id PK
        String title
        String classId FK
        String subject
        DateTime examDate
        Float maxMarks
        Float passingMarks
        Enum type
        String createdById FK
    }

    Grade {
        String id PK
        String studentId FK
        String examId FK
        Float marksObtained
        String grade
        String remarks
    }

    Attendance {
        String id PK
        String studentId FK
        DateTime date
        String status
        String remark
    }

    FeeStructure {
        String id PK
        String classId FK
        Enum feeType
        Float amount
        Int dueDate
    }

    Invoice {
        String id PK
        String invoiceNumber UK
        String studentId FK
        DateTime issueDate
        DateTime dueDate
        Float totalAmount
        Float discount
        Enum status
        String feeStructureId FK
    }

    Payment {
        String id PK
        String invoiceId FK
        Float amountPaid
        DateTime paymentDate
        String transactionId UK
        Enum method
        String receivedBy
    }

    Scholarship {
        String id PK
        String studentId FK
        String name
        Float amount
        Enum type
        DateTime validUntil
        Boolean isActive
    }

    ParentChild {
        String id PK
        String parentId FK
        String studentId FK
        String relationship
    }
```
